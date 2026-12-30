import * as THREE from 'three';

// ============================================================================
// 1. CUSTOM GLSL OCEAN SHADER (Silky Analytical Waves, Zero Blocky Facets!)
// ============================================================================
export function createOceanMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBeat: { value: 0 },
      uDeepColor: { value: new THREE.Color('#040a1a') },
      uShallowColor: { value: new THREE.Color('#1a3668') },
      uAccentColor: { value: new THREE.Color('#f4c76b') },
      uHorizonColor: { value: new THREE.Color('#161b3a') },
      uFogColor: { value: new THREE.Color('#090e24') },
      uFogDensity: { value: 0.0068 },
      uRipplePos: { value: new THREE.Vector2(0, 0) },
      uRippleTime: { value: -10.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uRipplePos;
      uniform float uRippleTime;
      varying vec3 vWorldPos;
      varying float vWaveH;
      varying float vRipple;

      float wave(vec2 p, vec2 dir, float freq, float speed, float amp) {
        return sin(dot(p, dir) * freq + uTime * speed) * amp;
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec2 p = wp.xz;

        float h = 0.0;
        h += wave(p, normalize(vec2(1.0, 0.35)), 0.14, 1.1, 0.22);
        h += wave(p, normalize(vec2(-0.6, 0.8)), 0.23, 1.35, 0.12);
        h += wave(p, normalize(vec2(0.25, -0.95)), 0.38, 1.85, 0.055);

        // Interactive expanding click/horn ripple ring
        float age = uTime - uRippleTime;
        float rDist = length(p - uRipplePos);
        float ripple = 0.0;
        if (age > 0.0 && age < 4.5) {
          float front = age * 14.0;
          float env = exp(-abs(rDist - front) * 0.42) * exp(-age * 0.65);
          ripple = sin((rDist - front) * 2.2) * env * 0.68;
          h += ripple;
        }

        wp.y += h;
        vWorldPos = wp.xyz;
        vWaveH = h;
        vRipple = abs(ripple);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBeat;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uAccentColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vWorldPos;
      varying float vWaveH;
      varying float vRipple;

      // Smooth C2 analytical trigonometric wave derivatives — zero blocky grid facets!
      vec3 waveNormal(vec2 p, float t) {
        float dx = 0.0;
        float dz = 0.0;

        vec2 d1 = normalize(vec2(0.92, 0.38));
        float ph1 = dot(p, d1) * 0.34 + t * 1.15;
        float c1 = cos(ph1) * 0.065;
        dx += c1 * d1.x; dz += c1 * d1.y;

        vec2 d2 = normalize(vec2(-0.55, 0.83));
        float ph2 = dot(p, d2) * 0.58 - t * 1.45;
        float c2 = cos(ph2) * 0.052;
        dx += c2 * d2.x; dz += c2 * d2.y;

        vec2 d3 = normalize(vec2(0.32, -0.94));
        float ph3 = dot(p, d3) * 1.05 + t * 1.9;
        float c3 = cos(ph3) * 0.036;
        dx += c3 * d3.x; dz += c3 * d3.y;

        vec2 d4 = normalize(vec2(-0.88, -0.46));
        float ph4 = dot(p, d4) * 1.85 - t * 2.3;
        float c4 = cos(ph4) * 0.022;
        dx += c4 * d4.x; dz += c4 * d4.y;

        return normalize(vec3(-dx, 1.0, -dz));
      }

      // Smooth sinusoidal caustic shimmer web
      float caustic(vec2 p, float t) {
        vec2 uv = p * 0.24;
        float a = sin(uv.x * 1.6 + t * 0.75 + sin(uv.y * 1.3 - t * 0.55));
        float b = cos(uv.y * 1.5 - t * 0.65 + cos(uv.x * 1.4 + t * 0.6));
        float ridge = 1.0 - abs(a + b) * 0.5;
        return pow(clamp(ridge, 0.0, 1.0), 5.0);
      }

      void main() {
        vec2 p = vWorldPos.xz;
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = waveNormal(p, uTime);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);

        // Deep liquid gradient + silky underwater caustic shimmer
        vec3 col = mix(uDeepColor, uShallowColor, clamp(vWaveH * 1.1 + 0.34, 0.0, 1.0));
        float cWeb = caustic(p, uTime);
        col += uShallowColor * cWeb * (0.36 + uBeat * 0.2);

        // Soft golden meridian reflection down the center channel
        float lane = exp(-p.x * p.x * 0.008);
        col += uAccentColor * lane * (0.055 + cWeb * 0.14);

        // Crisp multi-lobe moonlight specular shimmer path
        vec3 L = normalize(vec3(0.14, 0.38, -0.91));
        vec3 H = normalize(L + V);
        float specTight = pow(max(dot(N, H), 0.0), 140.0);
        float specBroad = pow(max(dot(N, H), 0.0), 22.0);
        col += mix(vec3(1.0, 0.94, 0.8), uAccentColor, 0.4) * (specTight * 0.95 + specBroad * 0.18);

        // Sky reflection blend on grazing angles
        col = mix(col, uHorizonColor * 1.05, fresnel * 0.58);

        // Interactive click/horn ripple ring glow
        col += uAccentColor * vRipple * 1.45;

        // Smooth atmospheric depth fog
        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.FrontSide,
  });
}

// ============================================================================
// 2. CUSTOM GLSL PIN-SHARP CIRCULAR STARFIELD & AURORA BOREALIS SKY DOME
// ============================================================================
export function createSkyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uBeat: { value: 0 },
      uTopColor: { value: new THREE.Color('#030614') },
      uHorizonColor: { value: new THREE.Color('#161b3a') },
      uAccentColor: { value: new THREE.Color('#f4c76b') },
      uAuroraStrength: { value: 0.72 },
      uSupernova: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBeat;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uAccentColor;
      uniform float uAuroraStrength;
      uniform float uSupernova;
      varying vec3 vDir;

      vec3 hash33(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.xxy + p.yxx) * p.zyx);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
        float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
        float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
        float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      // Crisp circular antialiased star layer (never square pixels!)
      vec3 starLayer(vec3 d, float scale, float density, float t) {
        vec3 p = d * scale;
        vec3 id = floor(p);
        vec3 f = fract(p) - 0.5;
        vec3 rnd = hash33(id);
        if (rnd.x < density) return vec3(0.0);

        vec3 offset = (rnd - 0.5) * 0.55;
        float dist = length(f - offset);
        float radius = mix(0.055, 0.13, rnd.y);
        float dotMask = smoothstep(radius, radius * 0.15, dist);
        float halo = exp(-dist * 10.0) * 0.35;
        float twinkle = 0.6 + 0.4 * sin(t * (2.2 + rnd.z * 4.5) + rnd.x * 120.0);
        vec3 tint = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.87, 0.62), rnd.z);
        return tint * (dotMask + halo) * twinkle;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Deep velvety twilight-to-zenith gradient
        vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.48));

        // Subtle warm golden horizon glow band
        float glowBand = exp(-abs(d.y - 0.03) * 16.0);
        sky += uAccentColor * glowBand * 0.18;

        // Two depth layers of crisp circular twinkling stars
        if (d.y > 0.01) {
          float starMask = smoothstep(0.02, 0.2, d.y);
          sky += starLayer(d, 72.0, 0.92, uTime) * starMask * 1.15;
          sky += starLayer(d, 138.0, 0.94, uTime * 1.3) * starMask * 0.72;
        }

        // Flowing Aurora Borealis ribbons across the midnight dome
        if (d.y > 0.05 && uAuroraStrength > 0.01) {
          vec2 uv = d.xz / (d.y + 0.3);
          float w1 = sin(uv.x * 1.7 + uTime * 0.22 + noise2(uv * 1.3 + uTime * 0.08) * 3.1);
          float w2 = cos(uv.y * 1.35 - uTime * 0.16 + noise2(uv * 2.0 - uTime * 0.06) * 2.6);
          float ribbon = smoothstep(0.32, 0.98, 0.5 + 0.5 * w1) * smoothstep(0.18, 0.95, 0.5 + 0.5 * w2);
          float vFade = smoothstep(0.06, 0.28, d.y) * smoothstep(0.95, 0.32, d.y);

          vec3 aCol1 = mix(vec3(0.10, 0.94, 0.64), vec3(1.0, 0.78, 0.28), uSupernova);
          vec3 aCol2 = mix(vec3(0.46, 0.38, 1.0), vec3(1.0, 0.35, 0.78), uSupernova);
          vec3 aurora = mix(aCol1, aCol2, clamp(uv.x * 0.25 + 0.5, 0.0, 1.0));
          sky += aurora * ribbon * vFade * uAuroraStrength * (0.48 + uBeat * 0.22 + uSupernova * 0.4);
        }

        // Luminous full moon disc in the far midnight sky
        vec3 moonDir = normalize(vec3(0.22, 0.38, -0.89));
        float mDot = dot(d, moonDir);
        float moonHalo = pow(max(mDot, 0.0), 48.0) * 0.28;
        float moonDisc = smoothstep(0.9992, 0.99955, mDot);
        sky += vec3(1.0, 0.95, 0.82) * (moonHalo + moonDisc * 1.25);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

// ============================================================================
// 3. CUSTOM GLSL FLICKERING CANDLE FLAME SHADER
// ============================================================================
export function createCandleFlameMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uLit: { value: 1.0 },
      uPhase: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uLit;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uTime * 8.5 + uPhase + p.y * 5.0) * 0.055 * uv.y;
        float swayZ = cos(uTime * 6.2 + uPhase * 1.7) * 0.035 * uv.y;
        p.x += sway;
        p.z += swayZ;
        p *= mix(0.01, 1.0, uLit);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLit;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - vec2(0.5, 0.32);
        float w = mix(0.28, 0.04, smoothstep(0.0, 0.72, vUv.y));
        float d = length(vec2(p.x / max(w, 0.02), (vUv.y - 0.38) * 1.45));
        float mask = smoothstep(0.75, 0.12, d);

        float flicker = 0.9 + 0.1 * sin(uTime * 19.0 + uPhase * 5.0);
        vec3 core = vec3(1.0, 0.98, 0.92);
        vec3 mid = vec3(1.0, 0.68, 0.18);
        vec3 tip = vec3(1.0, 0.28, 0.05);
        vec3 blueBase = vec3(0.25, 0.55, 1.0);

        vec3 col = mix(mid, tip, smoothstep(0.45, 0.95, vUv.y));
        col = mix(col, core, smoothstep(0.45, 0.0, d));
        col = mix(blueBase, col, smoothstep(0.04, 0.24, vUv.y));

        gl_FragColor = vec4(col * 1.9 * flicker * uLit, mask * uLit);
      }
    `,
  });
}

// ============================================================================
// 4. VOLUMETRIC GOD-RAY / FERRY SEARCHLIGHT CONE SHADER
// ============================================================================
export function createLightBeamMaterial(colorHex = '#ffdf9e', opacity = 0.12) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(vNormalV, vViewDir)), 1.65);
        float lenFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
        float shimmer = 0.85 + 0.15 * sin(vUv.x * 18.0 + uTime * 0.9);
        gl_FragColor = vec4(uColor, edge * lenFade * shimmer * uOpacity);
      }
    `,
  });
}

// ============================================================================
// 5. BESPOKE CINEMA GRADE + REFRACTIVE GOLDEN BOKEH LENS SPLAT POST-SHADER
// ============================================================================
export const CinemaGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uBeat: { value: 0 },
    uCA: { value: 0.0012 },
    uFlash: { value: 0.0 },
    uAspect: { value: 1.77 },
    uSplats: {
      value: [
        new THREE.Vector4(-10, -10, 99, 0),
        new THREE.Vector4(-10, -10, 99, 1),
        new THREE.Vector4(-10, -10, 99, 2),
        new THREE.Vector4(-10, -10, 99, 3),
        new THREE.Vector4(-10, -10, 99, 4),
      ],
    },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uBeat;
    uniform float uCA;
    uniform float uFlash;
    uniform float uAspect;
    uniform vec4 uSplats[5];
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      vec2 centered = uv - 0.5;
      float r2 = dot(centered, centered);

      vec2 refractOffset = vec2(0.0);
      vec3 bokehTint = vec3(0.0);
      for (int i = 0; i < 5; i++) {
        vec4 sp = uSplats[i];
        float age = sp.z;
        if (age >= 0.0 && age < 2.6) {
          vec2 d = uv - sp.xy;
          d.x *= uAspect;
          float dist = length(d);
          float rad = 0.02 + age * 0.09;
          float env = (1.0 - smoothstep(0.0, 2.6, age));
          float ring = exp(-pow((dist - rad) * 26.0, 2.0)) * env;
          float disc = smoothstep(rad * 0.85, 0.0, dist) * env * 0.32;
          refractOffset += normalize(d + vec2(0.0001)) * ring * 0.0075;
          vec3 gold = mix(vec3(1.0, 0.84, 0.45), vec3(0.48, 0.88, 1.0), fract(sp.w * 0.37));
          bokehTint += gold * (ring * 0.42 + disc * 0.22);
        }
      }

      vec2 sampleUv = uv + refractOffset;
      float ca = uCA * (1.0 + uBeat * 0.85 + uFlash * 2.2) * r2;
      vec2 dir = centered * ca;
      float cr = texture2D(tDiffuse, sampleUv + dir).r;
      float cg = texture2D(tDiffuse, sampleUv).g;
      float cb = texture2D(tDiffuse, sampleUv - dir).b;
      vec3 col = vec3(cr, cg, cb);

      col += bokehTint;

      float vig = smoothstep(0.96, 0.28, length(centered * vec2(1.05, 1.0)));
      col *= mix(0.76, 1.02, vig);

      float grain = (rand(uv * 480.0 + fract(uTime * 13.7)) - 0.5) * 0.02;
      col += grain;

      col += vec3(1.0, 0.92, 0.72) * uFlash * 0.14;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

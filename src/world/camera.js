import * as THREE from 'three';
import { REALMS } from '../data/memories.js';

// Dual-Mode Camera System:
// 1. CINEMA CRUISE / SCRUB: Smooth CatmullRomCurve3 rail through all 7 realms with pointer parallax & drag look-around spring-back!
// 2. FREE-FLY EXPLORE: Full WASD / Arrow / Q-E + mouse drag flight anywhere across the archipelago!
// Plus instant smooth glide directly to any Chapter or any of the 21 Photo Monuments!

export function createCameraController(camera, canvas) {
  // Hand-choreographed camera position rail weaving cleanly through all 7 realms
  const posCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 5.1, 16.5),    // 0.00 — Midnight Pavilion Establishing Shot (full sign + cake + both 2026 brownie photos!)
    new THREE.Vector3(0.2, 4.3, 8.2),     // 0.06 — Close Pavilion + Cake + Brownies
    new THREE.Vector3(0.0, 4.2, -16.0),   // 0.12 — Departing Pavilion into Emerald Ridge
    new THREE.Vector3(0.6, 3.8, -32.0),   // 0.18 — 2019 Couch & Coconut Toast
    new THREE.Vector3(-0.5, 4.2, -45.5),  // 0.24 — Mt. Rainier & Mini-Golf #1
    new THREE.Vector3(0.4, 3.9, -58.0),   // 0.30 — Autumn Gold & New Year's 2021
    new THREE.Vector3(0.2, 4.5, -83.0),   // 0.36 — Approaching El Arco de Cabo
    new THREE.Vector3(-0.6, 4.0, -93.0),  // 0.41 — Cabo Boat & El Arco Arch
    new THREE.Vector3(0.8, 4.2, -106.0),  // 0.46 — Lake Tahoe Granite Shores
    new THREE.Vector3(0.0, 4.0, -133.0),  // 0.52 — Entering Sunhat Boardwalk
    new THREE.Vector3(-0.3, 3.8, -147.0), // 0.58 — Mobile HQ & Bellevue Dusk
    new THREE.Vector3(0.2, 4.0, -161.0),  // 0.64 — Diner Sundae & EPS Finish Arch
    new THREE.Vector3(0.5, 4.3, -191.0),  // 0.70 — Black-Tie & Puget Ferry Approach
    new THREE.Vector3(-0.6, 4.2, -206.0), // 0.76 — Ferry Searchlights & Christmas Hearth
    new THREE.Vector3(0.0, 4.4, -242.0),  // 0.83 — Grand Voyager: Safari Arch & Amsterdam
    new THREE.Vector3(0.4, 4.2, -256.0),  // 0.89 — Lantern Brazier & Amsterdam Canals
    new THREE.Vector3(0.0, 5.4, -286.0),  // 0.95 — Ascending to Constellation Finale
    new THREE.Vector3(0.0, 5.8, -295.0),  // 1.00 — Grand Finale Observatory Overview
  ]);

  const lookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 4.1, -5.5),
    new THREE.Vector3(0.0, 3.3, -6.5),
    new THREE.Vector3(0.0, 3.2, -35.0),
    new THREE.Vector3(0.0, 2.9, -46.0),
    new THREE.Vector3(-1.5, 3.4, -57.0),
    new THREE.Vector3(0.0, 2.8, -72.0),
    new THREE.Vector3(-3.0, 4.0, -104.0),
    new THREE.Vector3(0.0, 3.0, -106.0),
    new THREE.Vector3(2.0, 3.0, -118.0),
    new THREE.Vector3(0.0, 2.8, -148.0),
    new THREE.Vector3(0.5, 2.8, -160.0),
    new THREE.Vector3(0.0, 3.5, -175.0),
    new THREE.Vector3(-1.0, 3.3, -208.0),
    new THREE.Vector3(1.5, 3.2, -220.0),
    new THREE.Vector3(-1.0, 3.6, -256.0),
    new THREE.Vector3(1.0, 3.4, -270.0),
    new THREE.Vector3(0.0, 6.2, -308.0),
    new THREE.Vector3(0.0, 6.4, -310.0),
  ]);

  // State
  let mode = 'cruise'; // 'cruise' | 'explore'
  let autoCruise = true;
  let t = 0.0;
  let targetT = 0.0;
  const cruiseSpeed = 0.0085; // ~115s leisurely cinematic tour through all 7 realms

  // Smooth fly-to override (used when clicking "Fly to Monument in 3D")
  let flyState = null;

  // Pointer parallax & drag look-around (yanylevin show.js spring-back style!)
  let ptrX = 0;
  let ptrY = 0;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragMoved = false;
  let lookYaw = 0;
  let lookPitch = 0;
  let targetYaw = 0;
  let targetPitch = 0;

  // Explore free-fly state
  const freePos = new THREE.Vector3(0, 4.6, 13.5);
  let freeYaw = 0;
  let freePitch = -0.05;
  const keys = new Set();

  // Reusable vectors
  const tmpPos = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);

  // Input listeners on canvas
  canvas.addEventListener('pointermove', (e) => {
    ptrX = (e.clientX / window.innerWidth) * 2 - 1;
    ptrY = -(e.clientY / window.innerHeight) * 2 + 1;

    if (isDragging) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 5) dragMoved = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;

      if (mode === 'explore') {
        freeYaw -= dx * 0.0042;
        freePitch = THREE.MathUtils.clamp(freePitch - dy * 0.0038, -1.25, 1.25);
      } else {
        targetYaw = THREE.MathUtils.clamp(targetYaw - dx * 0.0042, -1.15, 1.15);
        targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.0032, -0.65, 0.72);
      }
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
  });

  window.addEventListener('pointerup', () => {
    isDragging = false;
  });

  // Wheel scrolls smoothly through the timeline in Cruise mode (or nudges forward/back in Explore!)
  window.addEventListener('wheel', (e) => {
    if (document.querySelector('.modal:not(.hidden)') || !document.getElementById('intro-overlay').classList.contains('hidden')) {
      return;
    }
    flyState = null;
    if (mode === 'cruise') {
      autoCruise = false;
      targetT = THREE.MathUtils.clamp(targetT + e.deltaY * 0.00018, 0, 1);
    } else {
      camera.getWorldDirection(tmpDir);
      freePos.addScaledVector(tmpDir, -e.deltaY * 0.014);
      freePos.y = THREE.MathUtils.clamp(freePos.y, 1.6, 48);
    }
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  function setMode(nextMode) {
    if (nextMode === mode) return;
    mode = nextMode;
    flyState = null;
    if (mode === 'explore') {
      freePos.copy(camera.position);
      const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      freeYaw = euler.y;
      freePitch = THREE.MathUtils.clamp(euler.x, -1.2, 1.2);
    } else {
      // Snap timeline closest to current Z position when returning to Cruise
      const estT = THREE.MathUtils.clamp((13.5 - camera.position.z) / 308.5, 0, 1);
      t = estT;
      targetT = estT;
      targetYaw = 0;
      targetPitch = 0;
    }
  }

  function setAutoCruise(playing) {
    autoCruise = playing;
    if (playing) flyState = null;
  }

  function scrubTo(nextT, pauseCruise = true) {
    flyState = null;
    if (mode === 'explore') setMode('cruise');
    if (pauseCruise) autoCruise = false;
    targetT = THREE.MathUtils.clamp(nextT, 0, 1);
  }

  function jumpToRealm(realmIdx) {
    const r = REALMS[realmIdx];
    if (!r) return;
    flyState = null;
    if (mode === 'explore') {
      freePos.set(0, 4.6, r.zCenter + 14);
      freeYaw = 0;
      freePitch = -0.06;
    } else {
      targetT = r.tFocus;
    }
  }

  function flyToMemory(mem) {
    autoCruise = false;
    const goalPos = new THREE.Vector3(
      mem.pos[0] + mem.camOffset[0],
      mem.pos[1] + mem.camOffset[1],
      mem.pos[2] + mem.camOffset[2]
    );
    const goalLook = new THREE.Vector3(mem.pos[0], mem.pos[1], mem.pos[2]);

    if (mode === 'explore') {
      freePos.copy(goalPos);
      const m = new THREE.Matrix4().lookAt(goalPos, goalLook, worldUp);
      const euler = new THREE.Euler().setFromRotationMatrix(m, 'YXZ');
      freeYaw = euler.y;
      freePitch = euler.x;
      return;
    }

    flyState = {
      startPos: camera.position.clone(),
      goalPos,
      goalLook,
      progress: 0,
      locked: false,
    };
    // Keep underlying timeline near this memory's Z so scrubbing resumes cleanly
    targetT = THREE.MathUtils.clamp((13.5 - goalPos.z) / 308.5, 0, 1);
    t = targetT;
  }

  function getCurrentRealmIndex() {
    // Match against the realm directly ahead of the camera so the top badge always matches what you're looking at!
    const zFocus = camera.position.z - 15;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < REALMS.length; i++) {
      const d = Math.abs(zFocus - REALMS[i].zCenter);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }

  // Smoothly blends sky/fog/water atmosphere colors based on camera Z position across realms!
  const cSkyTop = new THREE.Color();
  const cSkyHor = new THREE.Color();
  const cFog = new THREE.Color();
  const cWDeep = new THREE.Color();
  const cWShallow = new THREE.Color();
  const cAccent = new THREE.Color();

  function computeAtmosphere(supernovaLevel = 0) {
    const z = camera.position.z - 15;
    let i0 = 0;
    let i1 = 0;
    let alpha = 0;

    for (let i = 0; i < REALMS.length - 1; i++) {
      const za = REALMS[i].zCenter;
      const zb = REALMS[i + 1].zCenter;
      if (z <= za && z >= zb) {
        i0 = i;
        i1 = i + 1;
        alpha = (za - z) / Math.max(1, za - zb);
        break;
      }
    }
    if (z < REALMS[REALMS.length - 1].zCenter) {
      i0 = i1 = REALMS.length - 1;
      alpha = 0;
    }

    const a = REALMS[i0];
    const b = REALMS[i1];
    const smooth = alpha * alpha * (3 - 2 * alpha);

    cSkyTop.set(a.skyTop).lerp(new THREE.Color(b.skyTop), smooth);
    cSkyHor.set(a.skyHorizon).lerp(new THREE.Color(b.skyHorizon), smooth);
    cFog.set(a.fogColor).lerp(new THREE.Color(b.fogColor), smooth);
    cWDeep.set(a.waterDeep).lerp(new THREE.Color(b.waterDeep), smooth);
    cWShallow.set(a.waterShallow).lerp(new THREE.Color(b.waterShallow), smooth);
    cAccent.set(a.accent).lerp(new THREE.Color(b.accent), smooth);

    return {
      skyTop: cSkyTop,
      skyHorizon: cSkyHor,
      fogColor: cFog,
      waterDeep: cWDeep,
      waterShallow: cWShallow,
      accent: cAccent,
      auroraStrength: THREE.MathUtils.lerp(a.auroraStrength, b.auroraStrength, smooth),
      supernova: supernovaLevel,
    };
  }

  function update(dt, isLive) {
    if (mode === 'explore') {
      const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 26 : 13.5) * dt;
      tmpDir.set(-Math.sin(freeYaw), 0, -Math.cos(freeYaw)).normalize();
      tmpRight.crossVectors(tmpDir, worldUp).normalize();

      if (keys.has('KeyW') || keys.has('ArrowUp')) freePos.addScaledVector(tmpDir, speed);
      if (keys.has('KeyS') || keys.has('ArrowDown')) freePos.addScaledVector(tmpDir, -speed);
      if (keys.has('KeyD') || keys.has('ArrowRight')) freePos.addScaledVector(tmpRight, speed);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) freePos.addScaledVector(tmpRight, -speed);
      if (keys.has('KeyE') || keys.has('PageUp')) freePos.y += speed * 0.7;
      if (keys.has('KeyQ') || keys.has('PageDown')) freePos.y -= speed * 0.7;

      freePos.x = THREE.MathUtils.clamp(freePos.x, -42, 42);
      freePos.y = THREE.MathUtils.clamp(freePos.y, 1.5, 48);
      freePos.z = THREE.MathUtils.clamp(freePos.z, -350, 32);

      camera.position.lerp(freePos, Math.min(1, dt * 10));
      const targetQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(freePitch, freeYaw, 0, 'YXZ'));
      camera.quaternion.slerp(targetQuat, Math.min(1, dt * 12));
      t = THREE.MathUtils.clamp((13.5 - camera.position.z) / 308.5, 0, 1);
      targetT = t;
      return;
    }

    // Fly-to monument override
    if (flyState) {
      flyState.progress = Math.min(1, flyState.progress + dt * 1.15);
      const ease = 1 - Math.pow(1 - flyState.progress, 3);
      camera.position.lerpVectors(flyState.startPos, flyState.goalPos, ease);
      camera.lookAt(flyState.goalLook);
      return;
    }

    // Cinema Auto-Cruise advancement
    if (isLive && autoCruise) {
      targetT += cruiseSpeed * dt;
      if (targetT >= 0.996) {
        targetT = 0.996;
        autoCruise = false;
      }
    }

    t += (targetT - t) * Math.min(1, dt * 4.5);

    // Spring look-around gently back toward center when not dragging
    if (!isDragging) {
      targetYaw *= Math.pow(0.06, dt);
      targetPitch *= Math.pow(0.06, dt);
    }
    lookYaw += (targetYaw - lookYaw) * Math.min(1, dt * 7.5);
    lookPitch += (targetPitch - lookPitch) * Math.min(1, dt * 7.5);

    posCurve.getPointAt(THREE.MathUtils.clamp(t, 0, 1), tmpPos);
    lookCurve.getPointAt(THREE.MathUtils.clamp(t, 0, 1), tmpLook);

    // Subtle handheld pointer parallax (pure yanylevin feel!)
    tmpPos.x += ptrX * 0.55;
    tmpPos.y += ptrY * 0.28;

    camera.position.copy(tmpPos);
    camera.lookAt(tmpLook);

    if (Math.abs(lookYaw) > 0.001 || Math.abs(lookPitch) > 0.001) {
      camera.rotateOnWorldAxis(worldUp, lookYaw);
      camera.rotateX(lookPitch);
    }
  }

  return {
    update,
    setMode,
    getMode: () => mode,
    setAutoCruise,
    isAutoCruise: () => autoCruise,
    scrubTo,
    getT: () => t,
    jumpToRealm,
    flyToMemory,
    getCurrentRealmIndex,
    computeAtmosphere,
    wasDragMoved: () => dragMoved,
  };
}

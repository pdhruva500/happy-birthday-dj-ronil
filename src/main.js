import './styles/main.css';
import * as THREE from 'three';
import { createProceduralMaterials } from './engine/mats.js';
import { createCinemaStage, startOrbLoader } from './engine/stage.js';
import { BirthdayAudioEngine } from './engine/audio.js';
import { CelebrationFXSystem } from './engine/fireworks.js';
import { buildArchipelagoWorld } from './world/realms.js';
import { buildMemoryMonuments } from './world/frames.js';
import { createCameraController } from './world/camera.js';
import { createHudController } from './ui/hud.js';

// ============================================================================
// MIDNIGHT ATLAS — HAPPY BIRTHDAY, RONIL
// Interactive 3D Archipelago Experience (2019–2026 -> 2027)
// ============================================================================

const canvas = document.getElementById('stage');
const orbCanvas = document.getElementById('orb-loader');
const stopOrbLoader = startOrbLoader(orbCanvas);

const stage = createCinemaStage(canvas);
const audio = new BirthdayAudioEngine();
const mats = createProceduralMaterials();
const fx = new CelebrationFXSystem(stage.scene, mats.glowSprite, audio, (str) => stage.triggerFlash(str));
const world = buildArchipelagoWorld(stage.scene, mats);
const camCtrl = createCameraController(stage.camera, canvas);

let isLive = false;
let starsCollected = 0;
let supernovaTarget = 0;
let supernovaLevel = 0;
let lastRealmIdx = -1;
let autoFinaleTimer = 0;

// HUD Controller
const hud = createHudController({
  onLaunch(withAudio) {
    isLive = true;
    stopOrbLoader();
    document.documentElement.classList.remove('loading');
    audio.init(withAudio);
    hud.updateMuteUI(withAudio);
    hud.updatePlayUI(true);

    // Kick off a joyful opening firework welcome over the Midnight Pavilion!
    fx.launchSalvo(new THREE.Vector3(0, 0, -14), 3);
    hud.updateStats(starsCollected, fx.totalLaunched);
    hud.showStamp(
      'WELCOME ABOARD · DEC 31',
      'Happy Birthday, Ronil!',
      'Click any photo frame, click landmarks, hunt all 7 Golden Stars, or click the sky for fireworks!',
      5600
    );
  },

  onSetMode(nextMode) {
    camCtrl.setMode(nextMode);
    if (nextMode === 'explore') {
      hud.showStamp('FREE-FLY MODE', 'Explore the Archipelago', 'Use WASD / Arrows to fly, Q/E for altitude, drag to look around.');
    }
  },

  onTogglePlay() {
    if (camCtrl.getMode() === 'explore') {
      camCtrl.setMode('cruise');
      hud.setModeUI('cruise');
      camCtrl.setAutoCruise(true);
      hud.updatePlayUI(true);
      return;
    }
    const next = !camCtrl.isAutoCruise();
    camCtrl.setAutoCruise(next);
    hud.updatePlayUI(next);
  },

  onScrub(val) {
    camCtrl.scrubTo(val, true);
    hud.updatePlayUI(false);
  },

  onJumpRealm(idx) {
    camCtrl.jumpToRealm(idx);
    hud.updatePlayUI(camCtrl.isAutoCruise());
  },

  onFlyToMemory(mem) {
    camCtrl.flyToMemory(mem);
    hud.updatePlayUI(false);
    hud.showStamp(mem.date.toUpperCase(), mem.title, mem.location);
  },

  onOpenLightbox() {
    audio.playPhotoOpen();
  },

  onToggleMute() {
    return audio.toggleMute();
  },

  onDjPrev() {
    const tr = audio.prevTrack();
    hud.updateDjTrack(tr);
    hud.updateMuteUI(true);
    hud.showStamp('🎧 DJ RONIL DECK', tr.title, 'Now spinning live with real-time 3D beat sync!');
  },

  onDjNext() {
    const tr = audio.nextTrack();
    hud.updateDjTrack(tr);
    hud.updateMuteUI(true);
    hud.showStamp('🎧 DJ RONIL DECK', tr.title, 'Now spinning live with real-time 3D beat sync!');
  },

  onToggleCandles() {
    handleCandleToggle();
  },

  onLaunchFireworkSalvo() {
    const dir = new THREE.Vector3();
    stage.camera.getWorldDirection(dir);
    const center = stage.camera.position.clone().addScaledVector(dir, 26);
    fx.launchSalvo(center, 5);
    hud.updateStats(starsCollected, fx.totalLaunched);
  },

  onGrandFinale() {
    camCtrl.setMode('cruise');
    hud.setModeUI('cruise');
    camCtrl.jumpToRealm(6);
    audio.setMuted(false);
    hud.updateMuteUI(true);
    fx.launchSalvo(new THREE.Vector3(0, 0, -308), 8);
    fx.releaseLanternWave(new THREE.Vector3(0, 2, -308), 18);
    hud.updateStats(starsCollected, fx.totalLaunched);
    hud.showStamp('GRAND FINALE · 2027', 'Cheers to You, Dad!', 'Happy Birthday DJ Ronil — from Prasham & Puja!');
  },
});

audio.onTrackChange = (tr) => hud.updateDjTrack(tr);

// Mount all 21 Real Family Photo Monuments + Pre-Compile Shaders for Zero-Stutter Launch
const memoryRig = buildMemoryMonuments(stage.scene, mats, (ratio) => {
  hud.setLoadProgress(ratio * 0.92);
});

memoryRig.ready.then(() => {
  // Pre-compile WebGL shader programs while intro ticket is displayed (yanylevin world-ready trick!)
  stage.renderer.compile(stage.scene, stage.camera);
  hud.setLoadProgress(1.0);
});

// Synchronized Candle Blow-Out & Relight Ceremony
function handleCandleToggle() {
  const currentlyLit = world.isCandlesLit();
  if (currentlyLit) {
    world.setCandlesLit(false);
    hud.updateCandleUI(false);
    audio.playCandleBlow();
    stage.triggerFlash(0.55);

    // Emit rising candle smoke at both cakes + launch celebration fireworks!
    world.cakePositions.forEach((cp) => fx.spawnCandleSmoke(cp.worldPos));
    const nearPos = stage.camera.position.z < -180 ? new THREE.Vector3(0, 0, -308) : new THREE.Vector3(0, 0, -8);
    fx.launchSalvo(nearPos, 7);
    hud.updateStats(starsCollected, fx.totalLaunched);

    hud.showStamp(
      'WISH MADE · DEC 31 MIDNIGHT',
      'Candles Blown Out! 🎂',
      'May every wish come true, Dad! Check your Birthday Card in the top bar anytime.',
      5500
    );
  } else {
    world.setCandlesLit(true);
    hud.updateCandleUI(true);
    audio.playPhotoOpen();
    hud.showStamp('READY FOR ROUND TWO', 'Candles Relit!', 'Click the cake or press B to make another birthday wish.');
  }
}

// ============================================================================
// RAYCASTING: HOVER GLOW, PHOTO LIGHTBOX, LANDMARK PROPS, STARS & SKY FIREWORKS
// ============================================================================
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let hoveredMonument = null;
let lastHoverTarget = null;
let pointerClientX = 0;
let pointerClientY = 0;
let elapsed = 0;

function getAllClickables() {
  return [...memoryRig.interactables, ...world.interactables];
}

canvas.addEventListener('pointermove', (e) => {
  pointerClientX = e.clientX;
  pointerClientY = e.clientY;
  pointerNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;

  if (!isLive || hud.isModalOpen()) {
    hoveredMonument = null;
    hud.setHoverTag(null);
    return;
  }

  raycaster.setFromCamera(pointerNdc, stage.camera);
  const hits = raycaster.intersectObjects(getAllClickables(), false);

  if (hits.length > 0 && hits[0].distance < 78) {
    const meta = hits[0].object.userData.interactive;
    if (meta && !(meta.type === 'star' && meta.starEntry.collected)) {
      canvas.classList.add('pointer-hover');
      hud.setHoverTag(meta, pointerClientX, pointerClientY);
      hoveredMonument = meta.type === 'memory' ? meta.monument : null;
      if (lastHoverTarget !== meta) {
        lastHoverTarget = meta;
        audio.playHoverTick();
      }
      return;
    }
  }

  canvas.classList.remove('pointer-hover');
  hud.setHoverTag(null);
  hoveredMonument = null;
  lastHoverTarget = null;
});

canvas.addEventListener('click', (e) => {
  if (!isLive || hud.isModalOpen() || camCtrl.wasDragMoved()) return;

  const normX = e.clientX / window.innerWidth;
  const normY = 1.0 - e.clientY / window.innerHeight;
  pointerNdc.x = normX * 2 - 1;
  pointerNdc.y = normY * 2 - 1;

  raycaster.setFromCamera(pointerNdc, stage.camera);
  const hits = raycaster.intersectObjects(getAllClickables(), false);

  if (hits.length > 0 && hits[0].distance < 85) {
    const meta = hits[0].object.userData.interactive;
    if (meta) {
      // 1. Clicked a 3D Family Photo Monument -> Open Museum Lightbox!
      if (meta.type === 'memory') {
        hud.openLightbox(meta.memoryIndex);
        return;
      }

      // 2. Clicked a Hidden Golden Compass Star!
      if (meta.type === 'star' && !meta.starEntry.collected) {
        meta.starEntry.collected = true;
        starsCollected++;
        audio.playStarCollect(starsCollected);
        fx.spawnSparkBurst(meta.starEntry.worldPos, '#ffe078', 85);
        stage.triggerFlash(0.45);
        stage.triggerLensSplat(normX, normY);
        hud.updateStats(starsCollected, fx.totalLaunched);

        if (starsCollected >= 7) {
          supernovaTarget = 1.0;
          fx.launchSalvo(meta.starEntry.worldPos, 9);
          hud.updateStats(starsCollected, fx.totalLaunched);
          hud.showStamp(
            '★ 7/7 COMPASS STARS COLLECTED ★',
            'SUPERNOVA DAD UNLOCKED!',
            'Golden Aurora Overdrive engaged! Certified World-Class Dad across every realm!',
            7000
          );
        } else {
          hud.showStamp(
            `GOLDEN COMPASS STAR ${starsCollected}/7`,
            meta.starEntry.label,
            `${7 - starsCollected} more hidden star${7 - starsCollected === 1 ? '' : 's'} waiting across the realms!`
          );
        }
        return;
      }

      // 3. Clicked an Interactive 3D Landmark Prop!
      if (meta.type === 'prop') {
        handlePropInteraction(meta, normX, normY);
        return;
      }
    }
  }

  // Clicked open sky or ocean -> Launch a 3D Firework Rocket + Refractive Golden Bokeh Lens Splat + Water Ripple!
  stage.triggerLensSplat(normX, normY);

  const oceanHits = raycaster.intersectObject(world.ocean, false);
  if (oceanHits.length > 0 && oceanHits[0].distance < 110) {
    const p = oceanHits[0].point;
    world.triggerWaterRipple(p.x, p.z, elapsed);
    fx.launchRocket(new THREE.Vector3(p.x, 14 + Math.random() * 10, p.z));
  } else {
    const target = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, 36);
    target.y = Math.max(10, Math.min(28, target.y));
    fx.launchRocket(target);
  }
  hud.updateStats(starsCollected, fx.totalLaunched);
});

function handlePropInteraction(meta, normX, normY) {
  stage.triggerLensSplat(normX, normY);
  if (meta.trigger) meta.trigger();

  switch (meta.propId) {
    case 'cake':
      handleCandleToggle();
      break;
    case 'minigolf':
      audio.playGolfPutt();
      fx.spawnSparkBurst(meta.worldPos, '#34d399', 55);
      hud.showStamp('CIRCLE CREEK HOLE #1', 'HOLE IN ONE! ⛳', 'Dad still claims the undisputed family mini-golf championship.');
      break;
    case 'boat':
      audio.playBoatHorn(false);
      world.triggerWaterRipple(meta.worldPos.x, meta.worldPos.z, elapsed);
      fx.spawnSparkBurst(meta.worldPos, '#38f9d7', 65);
      hud.showStamp('EL ARCO EXPRESS · 2022', 'ALL ABOARD CABO! 🚤', 'Orange lifejackets fastened — turquoise Baja shockwave deployed!');
      break;
    case 'mobilehq':
      audio.playLaptopShip();
      fx.spawnSparkBurst(meta.worldPos, '#fde047', 75);
      hud.showStamp('ACURA MOBILE HQ · 2024', 'CEO OF THE FRONT SEAT 💻', 'KPIs: 100% · Multitasking Level: Legendary Dad.');
      break;
    case 'ferry':
      audio.playBoatHorn(true);
      world.triggerWaterRipple(meta.worldPos.x, meta.worldPos.z, elapsed);
      fx.spawnSparkBurst(meta.worldPos, '#34d399', 60);
      hud.showStamp('WASHINGTON STATE FERRIES', 'PUGET FOGHORN SOUNDED! ⛴️', 'Cruising smoothly across Puget Sound into another awesome year.');
      break;
    case 'lanterns':
      audio.playLanternRelease();
      fx.releaseLanternWave(meta.worldPos, 18);
      hud.showStamp('GRAND VOYAGER · 2026', 'SKY LANTERNS RELEASED 🏮', 'From African safaris to Amsterdam canals — wishing you endless horizons!');
      break;
    default:
      break;
  }
}

// ============================================================================
// MAIN 60FPS ANIMATION LOOP
// ============================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // Beat-synced audio envelopes
  const lv = audio.getLevels();
  document.documentElement.style.setProperty('--beat', lv.low.toFixed(3));

  // Smooth supernova aurora overdrive if 7/7 stars collected
  supernovaLevel += (supernovaTarget - supernovaLevel) * Math.min(1, dt * 1.4);

  // Camera movement & realm detection
  camCtrl.update(dt, isLive);
  const realmIdx = camCtrl.getCurrentRealmIndex();
  if (realmIdx !== lastRealmIdx) {
    lastRealmIdx = realmIdx;
    audio.setRealm(realmIdx);
  }

  const atmosphere = camCtrl.computeAtmosphere(supernovaLevel);

  // Gentle automatic celebratory fireworks when cruising in Realm 6 Finale!
  if (isLive && realmIdx === 6) {
    autoFinaleTimer += dt;
    if (autoFinaleTimer > 2.35) {
      autoFinaleTimer = 0;
      fx.launchRocket(
        new THREE.Vector3(
          (Math.random() - 0.5) * 34,
          15 + Math.random() * 11,
          -308 + (Math.random() - 0.5) * 24
        )
      );
      hud.updateStats(starsCollected, fx.totalLaunched);
    }
  }

  // Update 3D world, monuments, fireworks, HUD timeline, and cinema post-processing
  world.updateWorld(elapsed, dt, lv.low, atmosphere);
  memoryRig.updateMonuments(elapsed, dt, hoveredMonument);
  fx.update(dt, elapsed);

  if (isLive) {
    hud.updateTimeline(camCtrl.getT(), realmIdx);
    hud.updatePlayUI(camCtrl.isAutoCruise());
    hud.updateDjEq(lv.bands);
  }

  stage.tickStage(dt, elapsed, lv.low);
  stage.render();
}

animate();

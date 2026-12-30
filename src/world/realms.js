import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { STAR_LOCATIONS } from '../data/memories.js';
import {
  createOceanMaterial,
  createSkyMaterial,
  createCandleFlameMaterial,
  createLightBeamMaterial,
} from '../engine/shaders.js';
import { createMarqueeTexture, createLaptopScreenTexture } from '../engine/mats.js';

// Builds the entire continuous 7-Realm Midnight Archipelago + interactive landmarks + 7 Golden Compass Stars
export function buildArchipelagoWorld(scene, mats) {
  const interactables = [];
  const updaters = [];
  const flameMaterials = [];
  const cakePositions = [];

  // ==========================================================================
  // GLOBAL LIGHTING, SKY DOME & CONTINUOUS CUSTOM GLSL OCEAN
  // ==========================================================================
  const hemiLight = new THREE.HemisphereLight('#a8c4ff', '#1a1f36', 1.15);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight('#ffe5b4', 1.55);
  dirLight.position.set(28, 42, 24);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 160;
  scene.add(dirLight);

  const skyMat = createSkyMaterial();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 48, 32), skyMat);
  scene.add(skyDome);

  const oceanMat = createOceanMaterial();
  const oceanGeo = new THREE.PlaneGeometry(420, 620, 140, 200);
  oceanGeo.rotateX(-Math.PI / 2);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(0, 0, -155);
  ocean.name = 'ocean';
  scene.add(ocean);

  // Subtle glowing brass meridian path markers guiding the eye between all 7 realms
  const buoyGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.7, 10);
  const buoyCapGeo = new THREE.SphereGeometry(0.16, 10, 10);
  for (let z = 6; z >= -300; z -= 10) {
    for (const side of [-1, 1]) {
      const x = side * (11.5 + Math.sin(z * 0.08) * 1.4);
      const post = new THREE.Mesh(buoyGeo, mats.brass);
      post.position.set(x, 0.25, z);
      scene.add(post);
      const cap = new THREE.Mesh(buoyCapGeo, mats.glowGold);
      cap.position.set(x, 0.68, z);
      scene.add(cap);
    }
  }

  // Helper to tag an entire group as clickable interactive landmark
  function registerInteractive(obj, meta) {
    obj.traverse((child) => {
      if (child.isMesh) {
        child.userData.interactive = meta;
        interactables.push(child);
      }
    });
  }

  // Helper: Procedural Birthday Brownie Cake with 5 Custom GLSL Shader Candles
  function createBirthdayCake(x, y, z, scale = 1.0) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.scale.setScalar(scale);

    // Fluted dark marble & brass pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.7, 0.9, 24), mats.darkMarble);
    ped.position.y = 0.45;
    group.add(ped);

    const trim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.07, 12, 36), mats.brass);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.92;
    group.add(trim);

    // Ceramic festive platter (homage to Jan 1 brownie platter!)
    const platter = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.18, 0.14, 24), mats.creamMat);
    platter.position.y = 0.98;
    group.add(platter);

    // Rich chocolate brownie cake tier + glossy ganache top
    const brownie = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.14, 0.56, 24), mats.brownieMat);
    brownie.position.y = 1.32;
    group.add(brownie);

    const ganache = new THREE.Mesh(
      new THREE.CylinderGeometry(1.11, 1.11, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: '#24100a', roughness: 0.22, metalness: 0.12 })
    );
    ganache.position.y = 1.58;
    group.add(ganache);

    // Berry / raspberry accents around rim (echoing the real photo!)
    const berryMat = new THREE.MeshStandardMaterial({
      color: '#c92a42',
      emissive: '#540a18',
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const berryGeo = new THREE.SphereGeometry(0.11, 10, 10);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const b = new THREE.Mesh(berryGeo, berryMat);
      b.position.set(Math.cos(a) * 0.9, 1.68, Math.sin(a) * 0.9);
      group.add(b);
    }

    // 5 Striped Birthday Candles with Flickering Shader Flames
    const candleGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.58, 10);
    const flameGeo = new THREE.PlaneGeometry(0.28, 0.48);
    const candleColors = ['#ff6b6b', '#ffd966', '#4ecdc4', '#f472b6', '#60a5fa'];

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const r = i === 0 ? 0.0 : 0.52;
      const cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;

      const candle = new THREE.Mesh(
        candleGeo,
        new THREE.MeshStandardMaterial({ color: candleColors[i], roughness: 0.45 })
      );
      candle.position.set(cx, 1.92, cz);
      group.add(candle);

      const fMat = createCandleFlameMaterial();
      fMat.uniforms.uPhase.value = i * 1.37;
      flameMaterials.push(fMat);

      // Crossed planes so flame looks 3D from every angle
      const f1 = new THREE.Mesh(flameGeo, fMat);
      f1.position.set(cx, 2.38, cz);
      group.add(f1);

      const f2 = new THREE.Mesh(flameGeo, fMat);
      f2.position.set(cx, 2.38, cz);
      f2.rotation.y = Math.PI / 2;
      group.add(f2);
    }

    // Warm candlelight glow
    const candleLight = new THREE.PointLight('#ffaa44', 4.5, 16, 1.7);
    candleLight.position.set(0, 2.55, 0);
    group.add(candleLight);

    cakePositions.push({ worldPos: new THREE.Vector3(x, y + 2.3 * scale, z), light: candleLight });

    registerInteractive(group, {
      type: 'prop',
      propId: 'cake',
      kicker: 'MIDNIGHT BIRTHDAY CAKE',
      title: 'Click to Blow Out Candles & Make a Wish!',
    });

    scene.add(group);
    return group;
  }

  // ==========================================================================
  // REALM 0 — THE MIDNIGHT PAVILION (z = 0)
  // ==========================================================================
  const pavilion = new THREE.Group();
  pavilion.position.set(0, 0, -2);

  // Stepped circular dark-marble & brushed-brass rotunda platform
  const deck1 = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 14.4, 0.75, 48), mats.darkMarble);
  deck1.position.y = 0.25;
  pavilion.add(deck1);

  const brassRim = new THREE.Mesh(new THREE.TorusGeometry(13.6, 0.14, 14, 64), mats.brass);
  brassRim.rotation.x = Math.PI / 2;
  brassRim.position.y = 0.65;
  pavilion.add(brassRim);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.06, 10, 48), mats.glowGold);
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 0.65;
  pavilion.add(innerRing);

  // 8 Fluted illuminated colonnade pillars around the rear/sides
  const colGeo = new THREE.CylinderGeometry(0.28, 0.34, 6.4, 14);
  const lampGeo = new THREE.SphereGeometry(0.28, 12, 12);
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI * 0.85 + (i / 7) * Math.PI * 1.7;
    if (Math.abs(a) < 0.35) continue; // keep center sightline completely open
    const cx = Math.sin(a) * 11.6;
    const cz = -Math.cos(a) * 11.6;
    const col = new THREE.Mesh(colGeo, mats.darkMarble);
    col.position.set(cx, 3.7, cz);
    pavilion.add(col);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.32, 14), mats.brass);
    cap.position.set(cx, 6.95, cz);
    pavilion.add(cap);

    const orb = new THREE.Mesh(lampGeo, mats.glowGold);
    orb.position.set(cx, 7.35, cz);
    pavilion.add(orb);
  }

  // Grand arched brass crown overhead
  const archGeo = new THREE.TorusGeometry(11.5, 0.18, 12, 64, Math.PI);
  const grandArch = new THREE.Mesh(archGeo, mats.brass);
  grandArch.position.set(0, 1.5, -6.5);
  pavilion.add(grandArch);

  // Illuminated Marquee Sign ("DEC 31 · MIDNIGHT EDITION / HAPPY BIRTHDAY RONIL")
  const marqueeTex = createMarqueeTexture(
    'DEC 31 · MIDNIGHT EDITION',
    'Happy Birthday, Ronil',
    '2019 — 2026 · WITH LOVE FROM PRASHAM & PUJA'
  );
  const marqueePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(13.5, 4.05),
    new THREE.MeshBasicMaterial({ map: marqueeTex, transparent: true, depthWrite: false })
  );
  marqueePlane.position.set(0, 7.6, -7.2);
  pavilion.add(marqueePlane);

  // Volumetric Pavilion God-Ray Spotlight Cone
  const pavBeamMat = createLightBeamMaterial('#ffdf9e', 0.1);
  const pavBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 6.2, 16, 24, 1, true), pavBeamMat);
  pavBeam.position.set(0, 8.2, -3.0);
  pavilion.add(pavBeam);
  updaters.push((t) => { pavBeamMat.uniforms.uTime.value = t; });

  const pavLight = new THREE.PointLight('#ffcf7a', 6.0, 34, 1.5);
  pavLight.position.set(0, 6.5, 1.0);
  pavilion.add(pavLight);

  scene.add(pavilion);

  // Centerpiece Interactive Birthday Brownie Cake!
  createBirthdayCake(0, 0.6, -4.6, 1.08);

  // ==========================================================================
  // REALM 1 — EMERALD RIDGE & EVERGREENS (2019–2021 · z = -52)
  // ==========================================================================
  const emerald = new THREE.Group();

  // Gently terraced evergreen islands spaced cleanly apart so the midnight river flows unobstructed
  const islandMat = new THREE.MeshStandardMaterial({ color: '#142921', roughness: 0.94, metalness: 0.04 });
  const leftLand = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 14.5, 1.8, 28), islandMat);
  leftLand.position.set(-20.5, 0.05, -51);
  leftLand.scale.set(1.0, 1.0, 1.65);
  emerald.add(leftLand);

  const rightLand = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 14.5, 1.8, 28), islandMat);
  rightLand.position.set(20.5, 0.05, -52);
  rightLand.scale.set(1.0, 1.0, 1.65);
  emerald.add(rightLand);

  // Procedural Snow-Capped Mt. Rainier Massif in left-rear twilight horizon (calibrated albedo — no bloom glare!)
  const rainierGroup = new THREE.Group();
  rainierGroup.position.set(-35, -0.5, -75);
  const mountainMat = new THREE.MeshStandardMaterial({ color: '#24354a', roughness: 0.92, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({
    color: '#b6cce0',
    emissive: '#1d324d',
    emissiveIntensity: 0.22,
    roughness: 0.85,
    flatShading: true,
  });

  const mainPeak = new THREE.Mesh(new THREE.ConeGeometry(24, 28, 9), mountainMat);
  mainPeak.position.y = 14;
  rainierGroup.add(mainPeak);

  const snowCap = new THREE.Mesh(new THREE.ConeGeometry(12.2, 14.2, 9), snowMat);
  snowCap.position.y = 21.1;
  rainierGroup.add(snowCap);

  const sidePeak1 = new THREE.Mesh(new THREE.ConeGeometry(15, 17, 7), mountainMat);
  sidePeak1.position.set(15, 8.5, 4);
  rainierGroup.add(sidePeak1);
  const snowSide1 = new THREE.Mesh(new THREE.ConeGeometry(6.5, 7.6, 7), snowMat);
  snowSide1.position.set(15, 13.4, 4);
  rainierGroup.add(snowSide1);
  emerald.add(rainierGroup);

  // 160 Instanced Swaying Pacific Northwest Fir Trees (with custom vertex wind shader!)
  const treeCount = 160;
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.8, 6);
  const foliageGeo = new THREE.ConeGeometry(1.15, 4.4, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#462c1c', roughness: 0.9 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: '#1b4735', roughness: 0.85, flatShading: true });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
  const dummy = new THREE.Object3D();
  const autumnColors = [new THREE.Color('#194635'), new THREE.Color('#21573f'), new THREE.Color('#c44d24'), new THREE.Color('#d98829')];

  for (let i = 0; i < treeCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tx = side * (10.5 + Math.random() * 16.5);
    const tz = -31 - Math.random() * 44;
    const sc = 0.72 + Math.random() * 1.15;

    dummy.position.set(tx, 1.2 + sc * 0.5, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 1.2 + sc * 2.5, tz);
    dummy.updateMatrix();
    foliageInst.setMatrixAt(i, dummy.matrix);

    // Mix Pacific evergreens with blazing October red-gold maples near 2020 autumn photo!
    const isAutumnZone = tz < -54 && Math.random() > 0.45;
    foliageInst.setColorAt(i, isAutumnZone ? autumnColors[2 + (i % 2)] : autumnColors[i % 2]);
  }
  emerald.add(trunkInst, foliageInst);

  // Interactive Prop 1: Circle Creek Mini-Golf Hole #1!
  const golfGroup = new THREE.Group();
  golfGroup.position.set(5.4, 0.9, -51.2);
  golfGroup.rotation.y = -0.32;

  const greenBase = new THREE.Mesh(
    new RoundedBoxGeometry(2.6, 0.25, 4.6, 3, 0.06),
    new THREE.MeshStandardMaterial({ color: '#1b8a4b', roughness: 0.85 })
  );
  golfGroup.add(greenBase);

  // Cedar side rails
  for (const sx of [-1.25, 1.25]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 4.65), mats.cedar);
    rail.position.set(sx, 0.14, 0);
    golfGroup.add(rail);
  }
  // Cup & waving #1 red flag
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16),
    new THREE.MeshBasicMaterial({ color: '#05080f' })
  );
  cup.position.set(0, 0.14, -1.55);
  golfGroup.add(cup);

  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 8), mats.brass);
  flagPole.position.set(0, 1.2, -1.55);
  golfGroup.add(flagPole);

  const flagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.48),
    new THREE.MeshStandardMaterial({ color: '#e63946', emissive: '#6e0d15', side: THREE.DoubleSide })
  );
  flagMesh.position.set(0.42, 2.02, -1.55);
  golfGroup.add(flagMesh);

  // Animated golf ball
  const golfBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 14, 14),
    new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4d4', emissiveIntensity: 0.4, roughness: 0.2 })
  );
  golfBall.position.set(0, 0.25, 1.6);
  golfGroup.add(golfBall);

  let golfAnim = -1;
  updaters.push((t, dt) => {
    flagMesh.rotation.y = Math.sin(t * 3.8) * 0.22;
    if (golfAnim >= 0) {
      golfAnim += dt;
      const p = Math.min(1, golfAnim / 0.85);
      const ease = 1 - Math.pow(1 - p, 2);
      golfBall.position.z = THREE.MathUtils.lerp(1.6, -1.55, ease);
      golfBall.position.y = p > 0.88 ? THREE.MathUtils.lerp(0.25, 0.05, (p - 0.88) / 0.12) : 0.25;
      if (golfAnim > 2.4) {
        golfAnim = -1;
        golfBall.position.set(0, 0.25, 1.6);
      }
    }
  });

  registerInteractive(golfGroup, {
    type: 'prop',
    propId: 'minigolf',
    kicker: 'CIRCLE CREEK HOLE #1 · 2019',
    title: 'Click to Putt for a Hole-in-One!',
    trigger: () => { golfAnim = 0; },
    worldPos: new THREE.Vector3(5.4, 1.5, -51.2),
  });
  emerald.add(golfGroup);

  // Easter Egg Prop: Tropical Frosted Coconut with Pink Umbrella (2019 Cafe Birthday Toast!)
  const cocoGroup = new THREE.Group();
  cocoGroup.position.set(5.4, 1.0, -39.0);
  const cocoStand = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 1.1, 14), mats.cedar);
  cocoStand.position.y = 0.55;
  cocoGroup.add(cocoStand);
  const coconut = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 16), mats.creamMat);
  coconut.position.y = 1.45;
  cocoGroup.add(coconut);
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 8), mats.brass);
  straw.position.set(0.18, 1.95, 0);
  straw.rotation.z = -0.35;
  cocoGroup.add(straw);
  const umbrella = new THREE.Mesh(
    new THREE.ConeGeometry(0.38, 0.22, 10),
    new THREE.MeshStandardMaterial({ color: '#ff5ea8', emissive: '#a81d5c', emissiveIntensity: 0.6 })
  );
  umbrella.position.set(0.34, 2.34, 0);
  umbrella.rotation.z = -0.35;
  cocoGroup.add(umbrella);
  emerald.add(cocoGroup);

  const emLight = new THREE.PointLight('#ff9f43', 5.0, 42, 1.4);
  emLight.position.set(0, 8, -52);
  emerald.add(emLight);
  scene.add(emerald);

  // ==========================================================================
  // REALM 2 — EL ARCO & SIERRA COBALT (2022 · z = -104)
  // ==========================================================================
  const cabo = new THREE.Group();

  // Sculpted Granite Sea Arch (El Arco de Cabo San Lucas!)
  const archGroup = new THREE.Group();
  archGroup.position.set(-11.5, -0.5, -104);
  archGroup.rotation.y = 0.35;

  const leftPillar = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 4.4, 15.5, 9), mats.sandstone);
  leftPillar.position.set(-5.2, 7.2, 0);
  leftPillar.rotation.z = -0.14;
  archGroup.add(leftPillar);

  const rightPillar = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 3.8, 14.5, 9), mats.sandstone);
  rightPillar.position.set(5.2, 6.8, 0);
  rightPillar.rotation.z = 0.16;
  archGroup.add(rightPillar);

  const archSpan = new THREE.Mesh(new THREE.TorusGeometry(5.6, 1.9, 8, 20, Math.PI), mats.sandstone);
  archSpan.position.set(0, 9.8, 0);
  archSpan.scale.set(1.05, 0.92, 1.15);
  archGroup.add(archSpan);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(3.2, 11, 7), mats.sandstone);
  spire.position.set(-7.5, 13.5, -2.5);
  archGroup.add(spire);

  // Warm turquoise under-arch glow light
  const archGlow = new THREE.PointLight('#22e0e6', 7.5, 32, 1.4);
  archGlow.position.set(0, 3.5, 1.5);
  archGroup.add(archGlow);
  cabo.add(archGroup);

  // Interactive Prop 2: Bobbing Cabo Excursion Skiff with 3 Bright Orange Lifejackets!
  const boatGroup = new THREE.Group();
  boatGroup.position.set(1.2, 0.35, -99.5);
  boatGroup.rotation.y = -0.45;

  const hull = new THREE.Mesh(
    new RoundedBoxGeometry(2.5, 0.9, 5.4, 4, 0.35),
    new THREE.MeshStandardMaterial({ color: '#c8d4e0', roughness: 0.55, metalness: 0.06 })
  );
  boatGroup.add(hull);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.56, 0.2, 5.0),
    new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.3 })
  );
  stripe.position.y = 0.15;
  boatGroup.add(stripe);

  // Three iconic orange lifejackets perched on seats!
  const vestMat = new THREE.MeshStandardMaterial({
    color: '#ff621f',
    emissive: '#782200',
    emissiveIntensity: 0.38,
    roughness: 0.55,
  });
  for (let i = -1; i <= 1; i++) {
    const vest = new THREE.Mesh(new RoundedBoxGeometry(0.54, 0.62, 0.26, 2, 0.08), vestMat);
    vest.position.set(i * 0.66, 0.68, -0.3 + Math.abs(i) * 0.25);
    boatGroup.add(vest);
  }

  let boatRock = 0;
  updaters.push((t, dt) => {
    boatRock = Math.max(0, boatRock - dt * 1.4);
    boatGroup.position.y = 0.35 + Math.sin(t * 2.1) * 0.18 + Math.sin(t * 9.0) * boatRock * 0.25;
    boatGroup.rotation.z = Math.sin(t * 1.6) * 0.06 + Math.sin(t * 7.5) * boatRock * 0.22;
    boatGroup.rotation.x = Math.cos(t * 1.3) * 0.04;
  });

  registerInteractive(boatGroup, {
    type: 'prop',
    propId: 'boat',
    kicker: 'CABO EXCURSION SKIFF · 2022',
    title: 'Click to Sound the Horn & Make Waves!',
    trigger: () => { boatRock = 1.0; },
    worldPos: new THREE.Vector3(1.2, 1.2, -99.5),
  });
  cabo.add(boatGroup);

  // Lake Tahoe Granite Boulder Shoreline on Right
  const tahoeGroup = new THREE.Group();
  tahoeGroup.position.set(13.5, 0, -109);
  const boulderGeo = new THREE.DodecahedronGeometry(2.8, 1);
  for (let i = 0; i < 12; i++) {
    const b = new THREE.Mesh(boulderGeo, mats.granite);
    b.position.set(
      (Math.random() - 0.3) * 10,
      0.5 + Math.random() * 1.8,
      (Math.random() - 0.5) * 16
    );
    b.scale.set(0.7 + Math.random() * 1.1, 0.5 + Math.random() * 0.7, 0.7 + Math.random() * 1.1);
    b.rotation.set(Math.random(), Math.random(), Math.random());
    tahoeGroup.add(b);
  }
  cabo.add(tahoeGroup);
  scene.add(cabo);

  // ==========================================================================
  // REALM 3 — SUNHAT BOARDWALK & FRONT-SEAT MOBILE HQ (2023–2024 · z = -156)
  // ==========================================================================
  const boardwalk = new THREE.Group();

  // Illuminated Cedar Trail Boardwalk spanning through Realm 3
  const plankDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 42), mats.cedar);
  plankDeck.position.set(0, 0.78, -155);
  boardwalk.add(plankDeck);

  // Warm brass trailhead lanterns lining the boardwalk
  const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.6, 8);
  for (let z = -136; z >= -172; z -= 6) {
    for (const sx of [-2.45, 2.45]) {
      const p = new THREE.Mesh(postGeo, mats.cedar);
      p.position.set(sx, 1.5, z);
      boardwalk.add(p);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mats.glowGold);
      bulb.position.set(sx, 2.38, z);
      boardwalk.add(bulb);
    }
  }

  // Red Picnic Table + Double-Scoop Waffle Ice Cream Cones (July 2023 homage!)
  const picnicGroup = new THREE.Group();
  picnicGroup.position.set(-4.6, 0.95, -142.5);
  picnicGroup.rotation.y = 0.25;
  const redWood = new THREE.MeshStandardMaterial({ color: '#c62828', roughness: 0.72 });
  const tableTop = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.16, 1.3, 2, 0.04), redWood);
  tableTop.position.y = 0.95;
  picnicGroup.add(tableTop);
  for (const bx of [-0.95, 0.95]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 1.1), redWood);
    leg.position.set(bx, 0.45, 0);
    picnicGroup.add(leg);
  }
  // Two sculptural double-scoop waffle cones!
  const coneMat = new THREE.MeshStandardMaterial({ color: '#d69e5c', roughness: 0.8 });
  const scoop1Mat = new THREE.MeshStandardMaterial({ color: '#ffd9b3', roughness: 0.5 });
  const scoop2Mat = new THREE.MeshStandardMaterial({ color: '#ff85a2', roughness: 0.5 });
  for (const cx of [-0.42, 0.42]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 10), coneMat);
    cone.rotation.x = Math.PI;
    cone.position.set(cx, 1.28, 0);
    picnicGroup.add(cone);
    const sc1 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), cx < 0 ? scoop1Mat : scoop2Mat);
    sc1.position.set(cx, 1.56, 0);
    picnicGroup.add(sc1);
  }
  boardwalk.add(picnicGroup);

  // Interactive Prop 3: THE LEGENDARY ACURA FRONT-SEAT MOBILE HQ! (July 2024 homage!)
  const hqGroup = new THREE.Group();
  hqGroup.position.set(4.5, 0.95, -153.5);
  hqGroup.rotation.y = -0.42;

  const hqPed = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.0, 20), mats.darkMarble);
  hqPed.position.y = 0.5;
  hqGroup.add(hqPed);

  // Sculpted Leather Steering Wheel
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(-0.25, 1.55, 0.25);
  wheelGroup.rotation.x = -0.45;
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1e2430', roughness: 0.4, metalness: 0.35 });
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.075, 12, 28), wheelMat);
  wheelGroup.add(wheelRim);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16), mats.brass);
  wheelHub.rotation.x = Math.PI / 2;
  wheelGroup.add(wheelHub);
  for (let s = 0; s < 3; s++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.06), wheelMat);
    const a = (s / 3) * Math.PI * 2 + Math.PI / 6;
    spoke.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0);
    spoke.rotation.z = a - Math.PI / 2;
    wheelGroup.add(spoke);
  }
  hqGroup.add(wheelGroup);

  // Glowing Open Laptop right beside steering wheel
  const laptopBase = new THREE.Mesh(
    new RoundedBoxGeometry(0.95, 0.06, 0.65, 2, 0.02),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.25 })
  );
  laptopBase.position.set(0.45, 1.06, -0.05);
  hqGroup.add(laptopBase);

  const screenTexNormal = createLaptopScreenTexture(false);
  const screenTexBoosted = createLaptopScreenTexture(true);
  const laptopScreenMat = new THREE.MeshBasicMaterial({ map: screenTexNormal });
  const laptopLid = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.62, 0.04, 2, 0.015), mats.darkMarble);
  laptopLid.position.set(0.45, 1.36, -0.36);
  laptopLid.rotation.x = -0.18;
  hqGroup.add(laptopLid);

  const laptopDisplay = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.54), laptopScreenMat);
  laptopDisplay.position.set(0.45, 1.36, -0.335);
  laptopDisplay.rotation.x = -0.18;
  hqGroup.add(laptopDisplay);

  let hqBoostTimer = 0;
  updaters.push((t, dt) => {
    if (hqBoostTimer > 0) {
      hqBoostTimer -= dt;
      wheelGroup.rotation.z += dt * 7.5;
      if (hqBoostTimer <= 0) {
        laptopScreenMat.map = screenTexNormal;
        laptopScreenMat.needsUpdate = true;
      }
    } else {
      wheelGroup.rotation.z = Math.sin(t * 1.1) * 0.28;
    }
  });

  registerInteractive(hqGroup, {
    type: 'prop',
    propId: 'mobilehq',
    kicker: 'ACURA MOBILE HQ · 2024',
    title: 'Click to Ship Code From the Driver’s Seat!',
    trigger: () => {
      hqBoostTimer = 2.6;
      laptopScreenMat.map = screenTexBoosted;
      laptopScreenMat.needsUpdate = true;
    },
    worldPos: new THREE.Vector3(4.5, 2.2, -153.5),
  });
  boardwalk.add(hqGroup);

  // Eastside Prep Cross-Country Finish Arch spanning over the boardwalk
  const xcArch = new THREE.Group();
  xcArch.position.set(0, 0.95, -165);
  for (const sx of [-2.85, 2.85]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 5.0, 12), mats.brass);
    leg.position.set(sx, 2.5, 0);
    xcArch.add(leg);
  }
  const crossBeam = new THREE.Mesh(new RoundedBoxGeometry(6.2, 0.58, 0.3, 2, 0.06), mats.darkMarble);
  crossBeam.position.set(0, 4.9, 0);
  xcArch.add(crossBeam);

  const bannerTex = createMarqueeTexture('EASTSIDE PREP · CROSS-COUNTRY', 'PROUD DAD FINISH LINE', 'ALWAYS CHEERING FROM THE SIDELINES');
  const xcBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.5),
    new THREE.MeshBasicMaterial({ map: bannerTex, transparent: true, depthWrite: false })
  );
  xcBanner.position.set(0, 4.95, 0.22);
  xcArch.add(xcBanner);
  boardwalk.add(xcArch);

  // Bellevue Downtown Twilight Skyline Silhouette on far left-rear (July 4th Dusk homage!)
  const skylineGroup = new THREE.Group();
  skylineGroup.position.set(-25, 0, -162);
  const towerMat = new THREE.MeshStandardMaterial({ color: '#141a33', roughness: 0.5, metalness: 0.4 });
  const winGlowMat = new THREE.MeshBasicMaterial({ color: '#ffd984' });
  const towerSpecs = [
    [-6, 11, 3.2], [-2.5, 16, 3.5], [1.5, 21, 3.8], [5.8, 14, 3.4], [9.5, 9.5, 3.0],
  ];
  towerSpecs.forEach(([tx, th, tw], idx) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), towerMat);
    b.position.set(tx, th / 2, (idx % 2) * 2.5);
    skylineGroup.add(b);
    // Warm lit window bands
    for (let wy = 2.0; wy < th - 1.2; wy += 1.6) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(tw * 0.72, 0.25), winGlowMat);
      strip.position.set(tx, wy, (idx % 2) * 2.5 + tw / 2 + 0.03);
      skylineGroup.add(strip);
    }
  });
  boardwalk.add(skylineGroup);
  scene.add(boardwalk);

  // ==========================================================================
  // REALM 4 — PUGET FERRY & HEARTHSIDE GLOW (2025 · z = -208)
  // ==========================================================================
  const ferryRealm = new THREE.Group();

  // Interactive Prop 4: Washington State Ferry Prow with Sweeping Searchlights!
  const ferryGroup = new THREE.Group();
  ferryGroup.position.set(-12.5, 0.2, -206);
  ferryGroup.rotation.y = 0.55;

  const ferryCream = new THREE.MeshStandardMaterial({ color: '#c8d2dc', roughness: 0.58, metalness: 0.06 });
  const ferryEmerald = new THREE.MeshStandardMaterial({ color: '#056e4d', roughness: 0.5 });
  const ferryDark = new THREE.MeshStandardMaterial({ color: '#131d2d', roughness: 0.4, metalness: 0.3 });
  const cabinWarm = new THREE.MeshStandardMaterial({
    color: '#ffd98a',
    emissive: '#eba334',
    emissiveIntensity: 0.95,
  });

  const lowerHull = new THREE.Mesh(new RoundedBoxGeometry(5.6, 2.2, 14.5, 3, 0.4), ferryCream);
  lowerHull.position.y = 1.0;
  ferryGroup.add(lowerHull);

  const greenBand = new THREE.Mesh(new THREE.BoxGeometry(5.78, 0.72, 14.2), ferryEmerald);
  greenBand.position.y = 1.85;
  ferryGroup.add(greenBand);

  const upperDeck = new THREE.Mesh(new RoundedBoxGeometry(4.6, 2.1, 10.6, 3, 0.25), ferryCream);
  upperDeck.position.y = 3.2;
  ferryGroup.add(upperDeck);

  // Dark window recess + glowing warm ferry cabin window panes
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.9, 9.6), ferryDark);
  winBand.position.y = 3.35;
  ferryGroup.add(winBand);

  for (let w = -3.8; w <= 3.8; w += 1.52) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(4.76, 0.55, 0.95), cabinWarm);
    pane.position.set(0, 3.35, w);
    ferryGroup.add(pane);
  }

  const wheelhouse = new THREE.Mesh(new RoundedBoxGeometry(3.1, 1.3, 3.6, 2, 0.15), ferryCream);
  wheelhouse.position.set(0, 4.85, 1.8);
  ferryGroup.add(wheelhouse);

  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.48, 2.8), ferryDark);
  bridgeGlass.position.set(0, 4.95, 2.05);
  ferryGroup.add(bridgeGlass);

  // Classic Washington State Ferry emerald funnel stack
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.7, 12), ferryEmerald);
  funnel.position.set(0, 5.2, -1.6);
  ferryGroup.add(funnel);
  const funnelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.46, 0.3, 12), ferryDark);
  funnelCap.position.set(0, 6.1, -1.6);
  ferryGroup.add(funnelCap);

  // Sweeping Twin Volumetric Searchlight Beams
  const searchBeamMat = createLightBeamMaterial('#d8f9ff', 0.14);
  const beamGeo = new THREE.CylinderGeometry(0.18, 2.8, 18, 16, 1, true);
  beamGeo.translate(0, -9, 0);
  beamGeo.rotateX(-Math.PI / 2);

  const searchBeam = new THREE.Mesh(beamGeo, searchBeamMat);
  searchBeam.position.set(0, 5.4, 3.6);
  ferryGroup.add(searchBeam);

  let ferryFlash = 0;
  updaters.push((t, dt) => {
    ferryFlash = Math.max(0, ferryFlash - dt * 1.1);
    searchBeam.rotation.y = Math.sin(t * 0.65) * 0.52;
    searchBeam.rotation.x = 0.16;
    searchBeamMat.uniforms.uTime.value = t;
    searchBeamMat.uniforms.uOpacity.value = 0.13 + ferryFlash * 0.24;
    ferryGroup.position.y = 0.2 + Math.sin(t * 1.4) * 0.15;
  });

  registerInteractive(ferryGroup, {
    type: 'prop',
    propId: 'ferry',
    kicker: 'WASHINGTON STATE FERRY · 2025',
    title: 'Click to Sound the Puget Foghorn!',
    trigger: () => { ferryFlash = 1.0; },
    worldPos: new THREE.Vector3(-10, 4.0, -206),
  });
  ferryRealm.add(ferryGroup);

  // Right Holiday Hearth Terrace with Sparkling Christmas Tree (honoring uploaded Pajamas photo!)
  const hearthDeck = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.8, 0.8, 28), mats.darkMarble);
  hearthDeck.position.set(11.5, 0.35, -214);
  ferryRealm.add(hearthDeck);

  const treeGroup = new THREE.Group();
  treeGroup.position.set(12.2, 0.75, -214.5);
  const pineMat = new THREE.MeshStandardMaterial({ color: '#145230', roughness: 0.8, flatShading: true });
  for (let tier = 0; tier < 4; tier++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(2.3 - tier * 0.48, 2.3 - tier * 0.22, 10),
      pineMat
    );
    cone.position.y = 1.5 + tier * 1.35;
    treeGroup.add(cone);
  }
  // Glowing tree star topper + twinkling red & gold ornaments
  const topper = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), mats.glowGold);
  topper.position.y = 6.95;
  treeGroup.add(topper);

  const ornGeo = new THREE.SphereGeometry(0.14, 8, 8);
  const ornRed = new THREE.MeshStandardMaterial({ color: '#ff3b4e', emissive: '#e01b32', emissiveIntensity: 1.4 });
  const ornGold = mats.glowGold;
  for (let i = 0; i < 24; i++) {
    const h = 1.0 + (i / 24) * 5.0;
    const rad = Math.max(0.3, 2.05 - h * 0.31);
    const a = i * 2.35;
    const orn = new THREE.Mesh(ornGeo, i % 2 === 0 ? ornGold : ornRed);
    orn.position.set(Math.cos(a) * rad, h, Math.sin(a) * rad);
    treeGroup.add(orn);
  }
  ferryRealm.add(treeGroup);
  scene.add(ferryRealm);

  // ==========================================================================
  // REALM 5 — GRAND VOYAGER: SAFARI & AMSTERDAM (2026 · z = -256)
  // ==========================================================================
  const voyager = new THREE.Group();

  // Left Island: Carved-Tusk Safari Lodge Archway & Savanna Acacias
  const safariIsland = new THREE.Group();
  safariIsland.position.set(-11.5, 0.4, -254);
  safariIsland.rotation.y = 0.36;

  const safariBase = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 9.0, 1.0, 24), mats.sandstone);
  safariIsland.add(safariBase);

  // Twin curved ivory elephant tusks framing the arch!
  const tuskMat = new THREE.MeshStandardMaterial({ color: '#f6efe0', roughness: 0.45 });
  for (const sx of [-1, 1]) {
    const tuskCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 4.2, 0.5, 0),
      new THREE.Vector3(sx * 4.7, 3.2, 0.3),
      new THREE.Vector3(sx * 2.4, 5.8, 0.1),
    ]);
    const tusk = new THREE.Mesh(new THREE.TubeGeometry(tuskCurve, 18, 0.36, 10, false), tuskMat);
    safariIsland.add(tusk);
  }

  // Timber roof beam & glowing white elephant emblem overhead
  const lodgeBeam = new THREE.Mesh(new RoundedBoxGeometry(9.6, 0.65, 1.4, 2, 0.1), mats.cedar);
  lodgeBeam.position.set(0, 6.1, 0);
  safariIsland.add(lodgeBeam);

  // Stylized glowing elephant silhouette crest above the beam
  const eleCrest = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 14, 14),
    new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffdf9e', emissiveIntensity: 1.3 })
  );
  eleCrest.scale.set(1.4, 0.85, 0.45);
  eleCrest.position.set(0, 7.15, 0);
  safariIsland.add(eleCrest);

  // Stylized flat-top acacia silhouette behind lodge
  const acaciaTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 4.6, 7), mats.cedar);
  acaciaTrunk.position.set(-4.8, 2.8, -3.5);
  safariIsland.add(acaciaTrunk);
  const acaciaTop = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 1.5, 0.9, 10),
    new THREE.MeshStandardMaterial({ color: '#334d2c', roughness: 0.9 })
  );
  acaciaTop.position.set(-4.8, 5.3, -3.5);
  safariIsland.add(acaciaTop);
  voyager.add(safariIsland);

  // Right Island: Amsterdam Stepped-Gable Canal Houses positioned cleanly behind Photo 21
  const amsIsland = new THREE.Group();
  amsIsland.position.set(16.2, 0.4, -264);
  amsIsland.rotation.y = -0.32;

  const amsBase = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 1.0, 24), mats.darkMarble);
  amsIsland.add(amsBase);

  const houseColors = ['#8c2f27', '#1f5561', '#b3742a', '#2e3f59'];
  const amsWinMat = new THREE.MeshStandardMaterial({
    color: '#ffe6a8',
    emissive: '#ffb347',
    emissiveIntensity: 1.4,
  });

  houseColors.forEach((hex, idx) => {
    const h = 5.4 + (idx % 2) * 1.4;
    const x = -4.2 + idx * 2.8;
    const house = new THREE.Mesh(
      new THREE.BoxGeometry(2.45, h, 3.2),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72 })
    );
    house.position.set(x, h / 2 + 0.5, -1.6);
    amsIsland.add(house);

    // Iconic Dutch stepped gable roofline
    const gable = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.9, 4), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72 }));
    gable.rotation.y = Math.PI / 4;
    gable.position.set(x, h + 1.4, -1.6);
    amsIsland.add(gable);

    // Warm lit Dutch windows
    for (let row = 0; row < 3; row++) {
      for (const wx of [-0.55, 0.55]) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.88), amsWinMat);
        w.position.set(x + wx, 1.8 + row * 1.45, 0.03);
        amsIsland.add(w);
      }
    }
  });
  voyager.add(amsIsland);

  // Interactive Prop 5: Central Voyager Lantern Brazier (releases sky lanterns!)
  const brazier = new THREE.Group();
  brazier.position.set(0, 0.6, -256);
  const brDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.7, 20), mats.darkMarble);
  brazier.add(brDeck);
  const brBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.55, 0.85, 16), mats.brass);
  brBowl.position.y = 0.8;
  brazier.add(brBowl);
  const brCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 16, 16),
    new THREE.MeshStandardMaterial({ color: '#ffd97d', emissive: '#ff962e', emissiveIntensity: 2.2 })
  );
  brCore.position.y = 1.25;
  brazier.add(brCore);

  registerInteractive(brazier, {
    type: 'prop',
    propId: 'lanterns',
    kicker: 'GRAND VOYAGER BRAZIER · 2026',
    title: 'Click to Release Sky Lanterns!',
    worldPos: new THREE.Vector3(0, 2.2, -256),
  });
  voyager.add(brazier);
  scene.add(voyager);

  // ==========================================================================
  // REALM 6 — THE CONSTELLATION FINALE (2027 · z = -308)
  // ==========================================================================
  const finale = new THREE.Group();
  finale.position.set(0, 0, -308);

  const finDeck = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 17.8, 1.2, 48), mats.darkMarble);
  finDeck.position.y = 0.4;
  finale.add(finDeck);

  const finTrim = new THREE.Mesh(new THREE.TorusGeometry(16.6, 0.18, 14, 64), mats.brass);
  finTrim.rotation.x = Math.PI / 2;
  finTrim.position.y = 1.05;
  finale.add(finTrim);

  // 3 Concentric Slowly Rotating Brushed-Brass Astronomical Orrery Rings!
  const orreryGroup = new THREE.Group();
  orreryGroup.position.set(0, 8.6, 0);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(14.5, 0.16, 14, 72), mats.brass);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(11.8, 0.13, 14, 64), mats.glowGold);
  const ring3 = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.11, 14, 56), mats.brass);
  ring1.rotation.set(0.38, 0, 0.22);
  ring2.rotation.set(-0.55, 0.3, -0.18);
  ring3.rotation.set(0.85, -0.4, 0.42);
  orreryGroup.add(ring1, ring2, ring3);

  updaters.push((t) => {
    ring1.rotation.y = t * 0.18;
    ring2.rotation.x = -0.55 + t * 0.24;
    ring2.rotation.z = t * 0.14;
    ring3.rotation.y = -t * 0.31;
  });
  finale.add(orreryGroup);

  // Grand Finale Glowing Marquee
  const finMarqueeTex = createMarqueeTexture(
    'DEC 31 → 2027 · MAKE A WISH',
    'Cheers to You, Dad!',
    'CLICK THE SKY FOR FIREWORKS · BLOW OUT THE CANDLES BELOW'
  );
  const finMarquee = new THREE.Mesh(
    new THREE.PlaneGeometry(16.5, 4.6),
    new THREE.MeshBasicMaterial({ map: finMarqueeTex, transparent: true, depthWrite: false })
  );
  finMarquee.position.set(0, 8.6, -11.5);
  finale.add(finMarquee);

  const finLight = new THREE.PointLight('#ffd875', 8.0, 48, 1.3);
  finLight.position.set(0, 7.5, 0);
  finale.add(finLight);

  scene.add(finale);

  // Grand Finale Synchronized Interactive Birthday Cake!
  createBirthdayCake(0, 1.0, -308, 1.25);

  // ==========================================================================
  // AMBIENT MAGICAL FIREFLIES & FALLING AUTUMN LEAVES ACROSS THE ARCHIPELAGO
  // ==========================================================================
  const moteCount = 900;
  const motePos = new Float32Array(moteCount * 3);
  const moteCol = new Float32Array(moteCount * 3);
  const cGold = new THREE.Color('#ffd97a');
  const cTeal = new THREE.Color('#5ef2d6');
  const cAutumn = new THREE.Color('#ff7b3b');

  for (let i = 0; i < moteCount; i++) {
    const z = 12 - Math.random() * 340;
    motePos[i * 3] = (Math.random() - 0.5) * 44;
    motePos[i * 3 + 1] = 0.8 + Math.random() * 14;
    motePos[i * 3 + 2] = z;

    const c = z < -30 && z > -72 && i % 2 === 0 ? cAutumn : i % 3 === 0 ? cTeal : cGold;
    moteCol[i * 3] = c.r;
    moteCol[i * 3 + 1] = c.g;
    moteCol[i * 3 + 2] = c.b;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));
  const moteMat = new THREE.PointsMaterial({
    size: 0.42,
    map: mats.glowSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  updaters.push((t, dt, beatLow) => {
    motes.position.y = Math.sin(t * 0.45) * 0.45;
    moteMat.size = 0.38 + beatLow * 0.18;
  });

  // ==========================================================================
  // 7 HIDDEN COLLECTIBLE GOLDEN COMPASS STARS (1 per realm!)
  // ==========================================================================
  const starGeo = new THREE.OctahedronGeometry(0.68, 0);
  const starRingGeo = new THREE.TorusGeometry(1.05, 0.055, 10, 32);
  const starMeshes = [];

  STAR_LOCATIONS.forEach((st, idx) => {
    const sg = new THREE.Group();
    sg.position.set(st.pos[0], st.pos[1], st.pos[2]);

    const coreMat = new THREE.MeshStandardMaterial({
      color: '#fff3c4',
      emissive: '#ffbf2e',
      emissiveIntensity: 2.3,
      roughness: 0.12,
      metalness: 0.8,
    });
    const core = new THREE.Mesh(starGeo, coreMat);
    sg.add(core);

    const haloRing = new THREE.Mesh(starRingGeo, mats.glowGold);
    sg.add(haloRing);

    const starLight = new THREE.PointLight('#ffd25a', 3.5, 12, 1.8);
    sg.add(starLight);

    const entry = {
      id: st.id,
      index: idx,
      label: st.label,
      hint: st.hint,
      group: sg,
      core,
      haloRing,
      light: starLight,
      collected: false,
      baseY: st.pos[1],
      worldPos: new THREE.Vector3(...st.pos),
    };
    starMeshes.push(entry);

    registerInteractive(sg, {
      type: 'star',
      starEntry: entry,
      kicker: `GOLDEN COMPASS STAR ${idx + 1}/7`,
      title: `Click to Collect: ${st.label}`,
    });

    scene.add(sg);
  });

  updaters.push((t, dt) => {
    starMeshes.forEach((s, i) => {
      if (s.collected) {
        if (s.group.scale.x > 0.01) {
          s.group.scale.multiplyScalar(Math.pow(0.01, dt * 3));
          s.group.position.y += dt * 4.5;
          s.light.intensity *= Math.pow(0.05, dt * 3);
        } else {
          s.group.visible = false;
        }
        return;
      }
      s.group.position.y = s.baseY + Math.sin(t * 2.2 + i * 1.1) * 0.35;
      s.core.rotation.y = t * 1.4 + i;
      s.core.rotation.x = Math.sin(t * 0.9 + i) * 0.4;
      s.haloRing.rotation.x = t * 1.1 + i;
      s.haloRing.rotation.y = -t * 0.8;
    });
  });

  // Synchronized candle lit/blown state across both Pavilion & Finale cakes
  let candlesLit = true;
  let candleLitFactor = 1.0;

  function setCandlesLit(lit) {
    candlesLit = lit;
  }

  function updateWorld(elapsed, dt, beatLow, atmosphere) {
    // Smoothly transition candle flames & glow
    const targetLit = candlesLit ? 1.0 : 0.0;
    candleLitFactor += (targetLit - candleLitFactor) * Math.min(1, dt * 5.0);
    for (const fm of flameMaterials) {
      fm.uniforms.uTime.value = elapsed;
      fm.uniforms.uLit.value = candleLitFactor;
    }
    for (const cp of cakePositions) {
      cp.light.intensity = (4.2 + Math.sin(elapsed * 14) * 0.45) * candleLitFactor;
    }

    // Update sky & ocean custom shaders with smoothly blended realm atmosphere
    skyMat.uniforms.uTime.value = elapsed;
    skyMat.uniforms.uBeat.value = beatLow;
    skyMat.uniforms.uTopColor.value.copy(atmosphere.skyTop);
    skyMat.uniforms.uHorizonColor.value.copy(atmosphere.skyHorizon);
    skyMat.uniforms.uAccentColor.value.copy(atmosphere.accent);
    skyMat.uniforms.uAuroraStrength.value = atmosphere.auroraStrength;
    skyMat.uniforms.uSupernova.value = atmosphere.supernova;

    oceanMat.uniforms.uTime.value = elapsed;
    oceanMat.uniforms.uBeat.value = beatLow;
    oceanMat.uniforms.uDeepColor.value.copy(atmosphere.waterDeep);
    oceanMat.uniforms.uShallowColor.value.copy(atmosphere.waterShallow);
    oceanMat.uniforms.uAccentColor.value.copy(atmosphere.accent);
    oceanMat.uniforms.uHorizonColor.value.copy(atmosphere.skyHorizon);
    oceanMat.uniforms.uFogColor.value.copy(atmosphere.fogColor);

    scene.fog.color.copy(atmosphere.fogColor);

    for (const fn of updaters) {
      fn(elapsed, dt, beatLow);
    }
  }

  function triggerWaterRipple(x, z, elapsed) {
    oceanMat.uniforms.uRipplePos.value.set(x, z);
    oceanMat.uniforms.uRippleTime.value = elapsed;
  }

  return {
    interactables,
    starMeshes,
    cakePositions,
    ocean,
    skyDome,
    setCandlesLit,
    isCandlesLit: () => candlesLit,
    triggerWaterRipple,
    updateWorld,
  };
}

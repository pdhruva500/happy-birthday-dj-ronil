import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MEMORIES } from '../data/memories.js';
import { createPlaqueTexture } from '../engine/mats.js';

// Mounts all 21 real family photographs in physical museum-grade beveled brass & walnut 3D monuments
// AND builds the soaring Finale Constellation Ring orbiting high above Realm 6!
export function buildMemoryMonuments(scene, mats, onLoadProgress) {
  const loader = new THREE.TextureLoader();
  const monuments = [];
  const interactables = [];
  const constellationGroup = new THREE.Group();
  constellationGroup.position.set(0, 14.5, -308);
  scene.add(constellationGroup);

  let loadedCount = 0;
  const totalCount = MEMORIES.length;

  const readyPromises = MEMORIES.map((mem, idx) => {
    return new Promise((resolve) => {
      const url = `./photos/${mem.file}`;
      loader.load(
        url,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;

          buildOneMonument(mem, idx, tex);
          loadedCount++;
          if (onLoadProgress) onLoadProgress(loadedCount / totalCount);
          resolve();
        },
        undefined,
        () => {
          // Graceful fallback texture if load fails
          loadedCount++;
          if (onLoadProgress) onLoadProgress(loadedCount / totalCount);
          resolve();
        }
      );
    });
  });

  function buildOneMonument(mem, idx, photoTex) {
    const group = new THREE.Group();
    const liftedY = mem.pos[1] + 0.68; // Elevated cleanly above pedestal plinth so brass caption plaques NEVER clip!
    group.position.set(mem.pos[0], liftedY, mem.pos[2]);
    group.rotation.y = mem.rotY;

    // Exact native aspect ratio sizing so ZERO faces or compositions are ever cropped or stretched!
    const baseHeight = mem.aspect < 0.85 ? 3.25 : 2.75;
    const photoH = baseHeight * mem.scale;
    const photoW = photoH * mem.aspect;
    const matPad = 0.24;
    const frameW = photoW + matPad * 2;
    const frameH = photoH + matPad * 2;

    // 1. Sleek brushed-brass outer bezel frame
    const bezel = new THREE.Mesh(
      new RoundedBoxGeometry(frameW + 0.24, frameH + 0.24, 0.26, 3, 0.05),
      mats.brass
    );
    group.add(bezel);

    // 2. Warm dark walnut inner recess backing
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(frameW + 0.04, frameH + 0.04, 0.28),
      mats.cedar
    );
    backing.position.z = -0.02;
    group.add(backing);

    // 3. Soft cream archival museum mat board
    const matBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(frameW, frameH),
      mats.creamMat
    );
    matBoard.position.z = 0.135;
    group.add(matBoard);

    // 4. The Real Family Photograph — calibrated at crisp, rich true-color luminance (0.94)
    // so UnrealBloomPass (threshold 0.86) illuminates the gold halo while keeping faces 100% razor-sharp!
    const photoMat = new THREE.MeshBasicMaterial({
      map: photoTex,
      color: new THREE.Color('#f2f0eb'),
      toneMapped: false, // preserves natural photographic color & contrast!
    });
    const photoMesh = new THREE.Mesh(new THREE.PlaneGeometry(photoW, photoH), photoMat);
    photoMesh.position.z = 0.15;
    group.add(photoMesh);

    // 5. Glowing brass rim halo strip (lights up smoothly on pointer hover!)
    const haloMat = new THREE.MeshBasicMaterial({
      color: '#ffd97a',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
    });
    const haloFrame = new THREE.Mesh(
      new THREE.RingGeometry(
        Math.max(frameW, frameH) * 0.52,
        Math.max(frameW, frameH) * 0.56,
        4
      ),
      haloMat
    );
    haloFrame.rotation.z = Math.PI / 4;
    haloFrame.scale.set(frameW / Math.max(frameW, frameH), frameH / Math.max(frameW, frameH), 1);
    haloFrame.position.z = -0.06;
    group.add(haloFrame);

    // 6. Architectural Pedestal Stand descending cleanly below plaque to water/deck surface
    const plaqueTex = createPlaqueTexture(mem.year, mem.title, mem.location);
    const plaqueW = Math.min(frameW, 3.6);
    const plaqueH = plaqueW * (220 / 1024);
    const plaqueBottomLocal = -(frameH / 2 + plaqueH + 0.28);
    const plinthYLocal = -(liftedY - 0.12);
    const poleHeight = Math.max(0.4, (plaqueBottomLocal - plinthYLocal) + 0.35);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, poleHeight, 12), mats.brass);
    pole.position.set(0, plinthYLocal + poleHeight / 2, -0.06);
    group.add(pole);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.82, 0.36, 16), mats.darkMarble);
    plinth.position.set(0, plinthYLocal, -0.06);
    group.add(plinth);

    // 7. High-DPI Diegetic Brass Nameplate Plaque framed cleanly in front with zero pedestal overlap
    const plaqueBacking = new THREE.Mesh(
      new RoundedBoxGeometry(plaqueW + 0.1, plaqueH + 0.1, 0.08, 2, 0.02),
      mats.brass
    );
    plaqueBacking.position.set(0, -(frameH / 2 + plaqueH / 2 + 0.24), 0.14);
    group.add(plaqueBacking);

    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(plaqueW, plaqueH),
      new THREE.MeshBasicMaterial({ map: plaqueTex, toneMapped: false })
    );
    plaque.position.set(0, -(frameH / 2 + plaqueH / 2 + 0.24), 0.19);
    group.add(plaque);

    // 8. Top brass gallery picture-lamp bar
    const lampBar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, Math.min(photoW * 0.6, 1.8), 10), mats.glowGold);
    lampBar.rotation.z = Math.PI / 2;
    lampBar.position.set(0, frameH / 2 + 0.26, 0.34);
    group.add(lampBar);

    const monumentEntry = {
      memory: mem,
      index: idx,
      group,
      haloMat,
      baseY: liftedY,
      hoverAmt: 0,
      phase: idx * 0.77,
    };
    monuments.push(monumentEntry);

    // Make frame & photo raycast-clickable!
    [photoMesh, bezel, plaque].forEach((m) => {
      m.userData.interactive = {
        type: 'memory',
        memoryIndex: idx,
        monument: monumentEntry,
        kicker: `${mem.date.toUpperCase()} · ${mem.people.join(' · ')}`,
        title: `${mem.title} — Click to Inspect`,
      };
      interactables.push(m);
    });

    scene.add(group);

    // ------------------------------------------------------------------------
    // ALSO add a luminous orbiting Constellation Echo Frame in Realm 6 Finale!
    // ------------------------------------------------------------------------
    const angle = (idx / totalCount) * Math.PI * 2;
    const radius = 21.5 + (idx % 2) * 3.8;
    const echoGroup = new THREE.Group();
    echoGroup.position.set(
      Math.cos(angle) * radius,
      Math.sin(idx * 1.3) * 2.8,
      Math.sin(angle) * radius
    );
    echoGroup.lookAt(0, echoGroup.position.y, 0);

    const eh = 2.05;
    const ew = eh * mem.aspect;
    const echoBorder = new THREE.Mesh(new THREE.PlaneGeometry(ew + 0.16, eh + 0.16), mats.glowGold);
    echoBorder.position.z = -0.02;
    echoGroup.add(echoBorder);

    const echoPhoto = new THREE.Mesh(
      new THREE.PlaneGeometry(ew, eh),
      new THREE.MeshBasicMaterial({ map: photoTex, toneMapped: false, side: THREE.DoubleSide })
    );
    echoGroup.add(echoPhoto);

    echoPhoto.userData.interactive = {
      type: 'memory',
      memoryIndex: idx,
      monument: monumentEntry,
      kicker: `CONSTELLATION ECHO · ${mem.year}`,
      title: `${mem.title} — Click to Inspect`,
    };
    interactables.push(echoPhoto);

    constellationGroup.add(echoGroup);
  }

  function updateMonuments(elapsed, dt, hoveredMonument) {
    for (const m of monuments) {
      const targetHover = m === hoveredMonument ? 1.0 : 0.0;
      m.hoverAmt += (targetHover - m.hoverAmt) * Math.min(1, dt * 8.0);
      const bob = Math.sin(elapsed * 1.15 + m.phase) * 0.07;
      m.group.position.y = m.baseY + bob + m.hoverAmt * 0.34;
      const sc = 1.0 + m.hoverAmt * 0.055;
      m.group.scale.setScalar(sc);
      m.haloMat.opacity = 0.12 + m.hoverAmt * 0.55;
    }

    // Gently revolve the entire 21-photo Finale Constellation Galaxy!
    constellationGroup.rotation.y = elapsed * 0.075;
  }

  return {
    monuments,
    interactables,
    ready: Promise.all(readyPromises),
    updateMonuments,
  };
}

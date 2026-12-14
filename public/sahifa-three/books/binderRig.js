// Standalone 3D Brown Full-Grain Leather 6-Ring Binder Rig & Animation Module
// Includes: 2-Stage Articulated Fold (Full-Height Right Flap First -> Left Cover Over Top),
// Chrome 6-Ring Hardware, Curved 100-Sheet Paper Pad, and Non-Mirrored Two-Sided Page Flipping.

export function createBookRig(THREE, textures, spec) {
  const binderWingW = 0.94;
  const binderD = 1.48;
  const binderThick = 0.036;
  const spineWallW = 0.162;
  const flapRiserH = 0.118;
  const smallFlapW = 0.34;
  const totalSheets = spec.totalSheets || 100;

  const root = new THREE.Group();
  root.name = 'brown_leather_ring_binder';

  const center = new THREE.Group();
  root.add(center);

  const leatherMat = new THREE.MeshPhysicalMaterial({
    map: textures.coverAlbedo,
    normalMap: textures.coverNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.coverRoughness,
    roughness: 1.0,
    metalness: 0.02,
    sheen: 0.28,
    sheenColor: new THREE.Color(0x9b6c4a),
  });

  // Right Wing
  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(binderWingW, binderThick, binderD), leatherMat);
  rightWing.position.set(binderWingW * 0.5, binderThick * 0.5, 0);
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;
  center.add(rightWing);

  // Stage 1: Full-Height Right Leather Flap
  const strapRiserPivot = new THREE.Group();
  strapRiserPivot.position.set(binderWingW, binderThick * 0.5, 0);
  center.add(strapRiserPivot);

  const riserWall = new THREE.Mesh(new THREE.BoxGeometry(flapRiserH, 0.024, binderD - 0.01), leatherMat);
  riserWall.position.set(flapRiserH * 0.5, 0, 0);
  strapRiserPivot.add(riserWall);

  const strapFlapPivot = new THREE.Group();
  strapFlapPivot.position.set(flapRiserH, 0, 0);
  strapRiserPivot.add(strapFlapPivot);

  const fullHeightFlap = new THREE.Mesh(new THREE.BoxGeometry(smallFlapW, 0.024, binderD - 0.01), leatherMat);
  fullHeightFlap.position.set(smallFlapW * 0.5, 0, 0);
  strapFlapPivot.add(fullHeightFlap);

  // Stage 2: Spine + Left Cover Wing
  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, binderThick * 0.5, 0);
  center.add(spinePivot);

  const spineWall = new THREE.Mesh(new THREE.BoxGeometry(spineWallW, binderThick * 0.94, binderD), leatherMat);
  spineWall.position.set(-spineWallW * 0.5, 0, 0);
  spinePivot.add(spineWall);

  const leftPivot = new THREE.Group();
  leftPivot.position.set(-spineWallW, 0, 0);
  spinePivot.add(leftPivot);

  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(binderWingW, binderThick, binderD), leatherMat);
  leftWing.position.set(-binderWingW * 0.5, 0, 0);
  leftWing.castShadow = true;
  leftWing.receiveShadow = true;
  leftPivot.add(leftWing);

  // Chrome 6-Ring Mechanism
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6e8ec,
    metalness: 1.0,
    roughness: 0.2,
    clearcoat: 0.45,
  });
  const spineRail = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.022, binderD - 0.18), chromeMat);
  spineRail.position.set(0.01, binderThick + 0.011, 0);
  center.add(spineRail);

  const ringZs = [-0.47, -0.34, -0.21, 0.21, 0.34, 0.47];
  const ringGeo = new THREE.TorusGeometry(0.066, 0.0128, 18, 42, Math.PI * 1.18);
  for (const rz of ringZs) {
    const ring = new THREE.Mesh(ringGeo, chromeMat);
    ring.position.set(0.044, binderThick + 0.028, rz);
    center.add(ring);
  }

  // 100-Sheet Paper Pad + Non-Mirrored Two-Sided Turning Page
  const padW = 0.82;
  const padD = 1.32;
  const padH = 0.064;
  const edgesMat = new THREE.MeshStandardMaterial({ map: textures.pageEdges, roughness: 0.9 });
  const frontMat = new THREE.MeshStandardMaterial({ map: textures.pageFront, roughness: 0.86, side: THREE.FrontSide });
  const backMat = new THREE.MeshStandardMaterial({ map: textures.pageBack, roughness: 0.88, side: THREE.BackSide });

  const padGeo = new THREE.BoxGeometry(padW, padH, padD);
  const padMesh = new THREE.Mesh(padGeo, [edgesMat, edgesMat, frontMat, edgesMat, edgesMat, edgesMat]);
  padMesh.position.set(0.055 + padW * 0.5, binderThick + padH * 0.5, 0);
  padMesh.castShadow = true;
  padMesh.receiveShadow = true;
  center.add(padMesh);

  const turnGeo = new THREE.PlaneGeometry(padW, padD, 20, 8);
  const turnPos = turnGeo.attributes.position;
  const turnUv = turnGeo.attributes.uv;
  function shapeTurn(theta, bend) {
    const cosT = Math.cos(theta), sinT = Math.sin(theta);
    const hingeY = binderThick + padH + 0.02;
    for (let i = 0; i < turnPos.count; i++) {
      const u = turnUv.getX(i);
      const v = turnUv.getY(i);
      const r = u * padW;
      const z = (0.5 - v) * padD;
      const arch = Math.sin(u * Math.PI) * (0.04 + Math.abs(bend) * 0.12);
      turnPos.setXYZ(i, r * cosT - arch * sinT * 0.45, hingeY + r * sinT + arch * 0.6, z);
    }
    turnPos.needsUpdate = true;
    turnGeo.computeVertexNormals();
  }
  const turnGroup = new THREE.Group();
  turnGroup.position.set(0.055, 0, 0);
  turnGroup.add(new THREE.Mesh(turnGeo, frontMat), new THREE.Mesh(turnGeo, backMat));
  turnGroup.visible = false;
  center.add(turnGroup);

  let foldCur = 0;
  let foldTarget = 0;
  let currentSheet = 1;
  let flipActive = false;
  let flipProgress = 0;
  let flipDir = 1;

  function applyFold(f) {
    foldCur = THREE.MathUtils.clamp(f, 0, 1);
    const flapStage = THREE.MathUtils.clamp(foldCur / 0.46, 0, 1);
    const flapEase = flapStage < 0.5 ? 2 * flapStage * flapStage : 1 - Math.pow(-2 * flapStage + 2, 2) / 2;
    strapRiserPivot.rotation.z = flapEase * Math.PI * 0.5;
    strapFlapPivot.rotation.z = THREE.MathUtils.clamp((flapStage - 0.25) / 0.75, 0, 1) * Math.PI * 0.5;

    const coverStage = THREE.MathUtils.clamp((foldCur - 0.44) / 0.56, 0, 1);
    const coverEase = coverStage < 0.5 ? 2 * coverStage * coverStage : 1 - Math.pow(-2 * coverStage + 2, 2) / 2;
    spinePivot.rotation.z = -coverEase * Math.PI * 0.5;
    leftPivot.rotation.z = -coverEase * Math.PI * 0.5;
    center.position.x = -0.02 - 0.44 * coverEase;
  }
  applyFold(0);

  function syncPad() {
    const frac = Math.max(0.14, (totalSheets + 1 - currentSheet) / totalSheets);
    padMesh.scale.y = frac;
    padMesh.position.y = binderThick + (padH * frac) * 0.5;
  }

  return {
    group: root,
    open() { foldTarget = 0; },
    close() { foldTarget = 1; },
    toggleOpen() { foldTarget = foldTarget > 0.5 ? 0 : 1; },
    flipNext() {
      if (foldTarget > 0.5) { foldTarget = 0; return; }
      if (currentSheet >= totalSheets) { currentSheet = 1; foldTarget = 1; syncPad(); return; }
      currentSheet += 1;
      syncPad();
      flipActive = true;
      flipProgress = 0;
      flipDir = 1;
    },
    flipPrev() {
      if (foldTarget > 0.5) { foldTarget = 0; return; }
      if (currentSheet <= 1) { foldTarget = 1; return; }
      currentSheet -= 1;
      syncPad();
      flipActive = true;
      flipProgress = 0;
      flipDir = -1;
    },
    getState() {
      return { open: foldTarget < 0.5, currentSheet, totalSheets };
    },
    update(dt) {
      if (Math.abs(foldCur - foldTarget) > 0.002) {
        applyFold(THREE.MathUtils.damp(foldCur, foldTarget, 6.8, dt));
      } else if (foldCur !== foldTarget) {
        applyFold(foldTarget);
      }
      if (flipActive) {
        flipProgress = Math.min(1, flipProgress + dt * 2.1);
        const p = flipProgress;
        const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const theta = flipDir === 1 ? ease * Math.PI : (1 - ease) * Math.PI;
        const bend = Math.sin(p * Math.PI) * 0.55 * flipDir;
        if (p >= 1) {
          flipActive = false;
          turnGroup.visible = false;
        } else {
          turnGroup.visible = foldCur < 0.12;
          shapeTurn(theta, bend);
        }
      }
    },
    dispose() {
      padGeo.dispose();
      ringGeo.dispose();
      turnGeo.dispose();
      leatherMat.dispose();
      chromeMat.dispose();
      edgesMat.dispose();
      frontMat.dispose();
      backMat.dispose();
    },
  };
}

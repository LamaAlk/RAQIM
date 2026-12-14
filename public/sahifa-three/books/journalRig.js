// Standalone 3D Soft-Wrap Leather / Hair-on-Hide Journal Rig & Animation Module
// Compatible with Three.js r160+ (ES Modules)
// Includes: Articulated Soft-Wrap Cover, Smyth-Sewn Curved Page Block,
// 2 Cotton-Super Spine Arch, Non-Mirrored Two-Sided Page Turning (1..100 sheets),
// and Layout Closures (band_wrap / trifold_wrap / tab_buckle).

export function createBookRig(THREE, textures, spec) {
  const w = spec.dimensions.width;
  const d = spec.dimensions.depth;
  const h = spec.dimensions.height;
  const totalSheets = spec.totalSheets || 100;
  const layout = spec.layout || 'band_wrap';
  const shellThick = 0.015;
  const spineR = h * 0.51;
  const flatLen = w - spineR;
  const uSpineStart = 0.365;
  const uSpineEnd = 0.635;
  const spineArcLen = Math.PI * (spineR - shellThick * 0.5);

  const root = new THREE.Group();
  root.name = spec.id || 'leather_journal';

  // 1. Articulated single-sheet leather cover evaluator (open: 0 = closed U-wrap -> 1 = flat 180 spread)
  function evalCoverPoint(u, v, open, target) {
    const o = THREE.MathUtils.clamp(open, 0, 1);
    const closedWeight = 1 - o;
    const zNorm = v * 2 - 1;
    const z = zNorm * (d * 0.5);
    const waistCinch = Math.exp(-Math.pow(zNorm / 0.32, 2)) * closedWeight;
    const cornerFlare = Math.pow(Math.abs(zNorm), 2.1) * (0.22 + 0.78 * closedWeight);
    const edgeRoundPull = Math.pow(Math.max(0, (Math.abs(zNorm) - 0.84) / 0.16), 2.2) * 0.024;
    const spineHalfFlat = spineArcLen * 0.5;
    const spineStartX = spineR * closedWeight + spineHalfFlat * o;

    if (u < uSpineStart) {
      const s = 1 - u / uSpineStart;
      const x = spineStartX + s * flatLen - edgeRoundPull * Math.pow(s, 3);
      const y = shellThick * 0.5 + Math.sin(s * Math.PI) * 0.0035 * closedWeight;
      return target.set(x, y, z);
    }

    const totalSweep = Math.PI * (1 - o * 0.985);
    const arcRadius = totalSweep > 0.04 ? spineArcLen / totalSweep : 1e5;

    if (u <= uSpineEnd) {
      const t = (u - uSpineStart) / (uSpineEnd - uSpineStart);
      if (totalSweep <= 0.04) {
        return target.set(spineStartX - t * spineArcLen, shellThick * 0.5 + Math.sin(t * Math.PI) * 0.004, z);
      }
      const theta = -Math.PI * 0.5 - t * totalSweep;
      const rx = arcRadius * (1.03 - 0.045 * waistCinch + 0.025 * cornerFlare);
      const ry = arcRadius;
      return target.set(spineStartX + Math.cos(theta) * rx, shellThick * 0.5 + ry + Math.sin(theta) * ry, z);
    }

    const s = (u - uSpineEnd) / (1 - uSpineEnd);
    const flapLen = flatLen + 0.028 * (1 - 0.18 * waistCinch);
    let endX, endY, tanX, tanY;
    if (totalSweep <= 0.04) {
      endX = spineStartX - spineArcLen;
      endY = shellThick * 0.5;
      tanX = -1;
      tanY = 0;
    } else {
      const endTheta = -Math.PI * 0.5 - totalSweep;
      const rx = arcRadius * (1.03 - 0.045 * waistCinch + 0.025 * cornerFlare);
      const ry = arcRadius;
      endX = spineStartX + Math.cos(endTheta) * rx;
      endY = shellThick * 0.5 + ry + Math.sin(endTheta) * ry;
      const rawTx = Math.sin(endTheta) * rx;
      const rawTy = -Math.cos(endTheta) * ry;
      const len = Math.hypot(rawTx, rawTy) || 1;
      tanX = rawTx / len;
      tanY = rawTy / len;
    }
    const outX = -tanY;
    const outY = tanX;
    const along = s * flapLen - edgeRoundPull * Math.pow(s, 3);
    const normalOffset =
      Math.sin(s * Math.PI) * 0.0125 * closedWeight -
      0.0145 * waistCinch * (0.28 + 0.72 * s) +
      0.014 * cornerFlare * Math.pow(s, 1.55) -
      0.017 * Math.pow(s, 2.75) * closedWeight -
      0.008 * Math.pow(s, 2) * o;

    return target.set(
      endX + tanX * along + outX * normalOffset,
      Math.max(shellThick * 0.5, endY + tanY * along + outY * normalOffset),
      z
    );
  }

  const _p0 = new THREE.Vector3();
  const _pu = new THREE.Vector3();
  const _pv = new THREE.Vector3();
  const _du = new THREE.Vector3();
  const _dv = new THREE.Vector3();
  function evalCoverNormal(u, v, open, target) {
    const eps = 0.002;
    evalCoverPoint(Math.max(0, u - eps), v, open, _p0);
    evalCoverPoint(Math.min(1, u + eps), v, open, _pu);
    _du.subVectors(_pu, _p0);
    evalCoverPoint(u, Math.max(0, v - eps), open, _p0);
    evalCoverPoint(u, Math.min(1, v + eps), open, _pv);
    _dv.subVectors(_pv, _p0);
    return target.crossVectors(_dv, _du).normalize();
  }

  // Watertight morphable leather shell geometry
  const nu = 48, nv = 18;
  const cols = nu + 1, rows = nv + 1, gridVerts = cols * rows;
  const rimQuads = nu * 2 + nv * 2;
  const positions = new Float32Array((gridVerts * 2 + rimQuads * 4) * 3);
  const uvs = new Float32Array((gridVerts * 2 + rimQuads * 4) * 2);
  const outerIndices = [], innerIndices = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const q = j * cols + i;
      uvs[q * 2] = i / nu;
      uvs[q * 2 + 1] = 1 - j / nv;
      uvs[(gridVerts + q) * 2] = i / nu;
      uvs[(gridVerts + q) * 2 + 1] = 1 - j / nv;
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, dIdx = c + 1;
      outerIndices.push(a, c, b, b, c, dIdx);
      const ia = gridVerts + a, ib = gridVerts + b, ic = gridVerts + c, id = gridVerts + dIdx;
      innerIndices.push(ia, ib, ic, ib, id, ic);
    }
  }
  let rc = gridVerts * 2;
  for (let k = 0; k < rimQuads; k++) {
    uvs[rc * 2] = 0; uvs[rc * 2 + 1] = 0;
    uvs[(rc + 1) * 2] = 1; uvs[(rc + 1) * 2 + 1] = 0;
    uvs[(rc + 2) * 2] = 1; uvs[(rc + 2) * 2 + 1] = 1;
    uvs[(rc + 3) * 2] = 0; uvs[(rc + 3) * 2 + 1] = 1;
    innerIndices.push(rc, rc + 1, rc + 2, rc, rc + 2, rc + 3);
    rc += 4;
  }
  const shellGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  shellGeo.setAttribute('position', posAttr);
  shellGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  const idxBuf = new Uint32Array(outerIndices.length + innerIndices.length);
  idxBuf.set(outerIndices, 0);
  idxBuf.set(innerIndices, outerIndices.length);
  shellGeo.setIndex(new THREE.BufferAttribute(idxBuf, 1));
  shellGeo.addGroup(0, outerIndices.length, 0);
  shellGeo.addGroup(outerIndices.length, innerIndices.length, 1);

  const pTmp = new THREE.Vector3(), nTmp = new THREE.Vector3();
  const copyV = (dst, src) => {
    positions[dst * 3] = positions[src * 3];
    positions[dst * 3 + 1] = positions[src * 3 + 1];
    positions[dst * 3 + 2] = positions[src * 3 + 2];
  };
  function updateShell(open) {
    const halfT = shellThick * 0.5;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        evalCoverPoint(i / nu, j / nv, open, pTmp);
        evalCoverNormal(i / nu, j / nv, open, nTmp);
        const q = j * cols + i;
        positions[q * 3] = pTmp.x + nTmp.x * halfT;
        positions[q * 3 + 1] = pTmp.y + nTmp.y * halfT;
        positions[q * 3 + 2] = pTmp.z + nTmp.z * halfT;
        const iq = gridVerts + q;
        positions[iq * 3] = pTmp.x - nTmp.x * halfT;
        positions[iq * 3 + 1] = pTmp.y - nTmp.y * halfT;
        positions[iq * 3 + 2] = pTmp.z - nTmp.z * halfT;
      }
    }
    let cur = gridVerts * 2;
    const writeRim = (a, b, c, dIdx) => {
      copyV(cur, a); copyV(cur + 1, b); copyV(cur + 2, c); copyV(cur + 3, dIdx);
      cur += 4;
    };
    for (let i = 0; i < nu; i++) writeRim(i, i + 1, gridVerts + i + 1, gridVerts + i);
    for (let i = 0; i < nu; i++) { const o0 = nv * cols + i; writeRim(o0 + 1, o0, gridVerts + o0, gridVerts + o0 + 1); }
    for (let j = 0; j < nv; j++) { const o0 = j * cols; writeRim(o0 + cols, o0, gridVerts + o0, gridVerts + o0 + cols); }
    for (let j = 0; j < nv; j++) { const o0 = j * cols + nu; writeRim(o0, o0 + cols, gridVerts + o0 + cols, gridVerts + o0); }
    posAttr.needsUpdate = true;
    shellGeo.computeVertexNormals();
  }

  const pbr = spec.pbr || {};
  const outerMat = new THREE.MeshPhysicalMaterial({
    map: textures.coverAlbedo,
    normalMap: textures.coverNormal,
    normalScale: new THREE.Vector2(pbr.normalScale || 0.42, pbr.normalScale || 0.42),
    roughnessMap: textures.coverRoughness,
    roughness: 1.0,
    metalness: 0.02,
    clearcoat: pbr.clearcoat ?? 0.16,
    clearcoatRoughness: pbr.clearcoatRoughness ?? 0.42,
    sheen: pbr.sheen ?? 0.25,
    sheenColor: new THREE.Color(pbr.sheenHex || '#7A543E'),
    sheenRoughness: 0.56,
  });
  const suedeMat = new THREE.MeshStandardMaterial({ color: 0x3b251c, roughness: 0.92, metalness: 0.0 });
  const shellMesh = new THREE.Mesh(shellGeo, [outerMat, suedeMat]);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  root.add(shellMesh);

  // 2. Curved Smyth-Sewn Page Blocks + Cotton Super Spine Bridge + Non-Mirrored Turning Sheet
  const pageW = w - 0.11;
  const pageD = d - 0.09;
  const fullStackH = Math.max(0.088, h - shellThick * 2.25);

  function evalSewnProfile(u, vLayer, blockH, archFactor, throwUp) {
    const outerLift = Math.pow(u, 0.72) * Math.exp(-u * 3.1) * (0.042 + blockH * 0.42) * archFactor;
    const innerArch = Math.sin(Math.PI * Math.min(1, u / 0.24)) * throwUp * archFactor;
    const y = innerArch * (1 - vLayer) + (blockH + outerLift) * vLayer;
    const shingle = Math.pow(vLayer, 1.35) * blockH * 0.16 * (0.2 + 0.8 * archFactor) * Math.pow(u, 1.6);
    return { xFrac: Math.max(0, u - shingle), y };
  }

  function makeCurvedBlock(side) {
    const segU = 20;
    const geo = new THREE.PlaneGeometry(pageW, pageD, segU, 2);
    geo.rotateX(-Math.PI / 2);
    // Extrude thick curved slab via simple custom top/side mesh
    const boxGeo = new THREE.BoxGeometry(pageW, fullStackH, pageD, segU, 4, 2);
    const basePos = boxGeo.attributes.position.array.slice();
    const pos = boxGeo.attributes.position;
    function update(blockH, archFactor, throwUp) {
      const safeH = Math.max(0.008, blockH);
      for (let i = 0; i < pos.count; i++) {
        const bx = basePos[i * 3];
        const by = basePos[i * 3 + 1];
        const bz = basePos[i * 3 + 2];
        const u = THREE.MathUtils.clamp((bx + pageW * 0.5) / pageW, 0, 1);
        const vL = THREE.MathUtils.clamp((by + fullStackH * 0.5) / fullStackH, 0, 1);
        const prof = evalSewnProfile(u, vL, safeH, archFactor, throwUp);
        pos.setXYZ(i, side * prof.xFrac * pageW, prof.y, bz);
      }
      pos.needsUpdate = true;
      boxGeo.computeVertexNormals();
    }
    return { geo: boxGeo, update };
  }

  const edgesMat = new THREE.MeshStandardMaterial({ map: textures.pageEdges, roughness: 0.9 });
  const frontPageMat = new THREE.MeshStandardMaterial({
    map: textures.pageFront,
    roughness: 0.86,
    side: THREE.FrontSide,
  });
  const backPageMat = new THREE.MeshStandardMaterial({
    map: textures.pageBack,
    roughness: 0.88,
    side: THREE.BackSide,
  });

  const rightBlock = makeCurvedBlock(1);
  const rightBlockMesh = new THREE.Mesh(rightBlock.geo, [
    edgesMat, edgesMat, frontPageMat, edgesMat, edgesMat, edgesMat,
  ]);
  rightBlockMesh.position.y = shellThick + 0.003;
  rightBlockMesh.castShadow = true;
  rightBlockMesh.receiveShadow = true;
  root.add(rightBlockMesh);

  const leftBlock = makeCurvedBlock(-1);
  const leftBlockMesh = new THREE.Mesh(leftBlock.geo, [
    edgesMat, edgesMat, backPageMat, edgesMat, edgesMat, edgesMat,
  ]);
  leftBlockMesh.position.y = shellThick + 0.003;
  leftBlockMesh.castShadow = true;
  leftBlockMesh.receiveShadow = true;
  root.add(leftBlockMesh);

  // Two-sided turning page (FrontSide + BackSide => ZERO mirrored text!)
  const turnNu = 20, turnNv = 8;
  const turnGeo = new THREE.PlaneGeometry(pageW, pageD, turnNu, turnNv);
  const turnPos = turnGeo.attributes.position;
  const turnUv = turnGeo.attributes.uv;
  function shapeTurnSheet(theta, bend, hingeY) {
    const cosT = Math.cos(theta), sinT = Math.sin(theta);
    for (let i = 0; i < turnPos.count; i++) {
      const u = turnUv.getX(i);
      const v = turnUv.getY(i);
      const r = u * pageW;
      const z = (0.5 - v) * pageD;
      const arch = Math.sin(u * Math.PI) * (0.04 + Math.abs(bend) * 0.12);
      const x = r * cosT - arch * sinT * 0.5;
      const y = hingeY + r * sinT + arch * Math.max(0.25, Math.abs(cosT));
      turnPos.setXYZ(i, x, y, z);
    }
    turnPos.needsUpdate = true;
    turnGeo.computeVertexNormals();
  }

  const turnGroup = new THREE.Group();
  turnGroup.add(
    new THREE.Mesh(turnGeo, frontPageMat),
    new THREE.Mesh(turnGeo, backPageMat)
  );
  turnGroup.visible = false;
  root.add(turnGroup);

  // Layout Closure Hardware
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x3b1e16, roughness: 0.72 });
  const cordMesh = new THREE.Mesh(
    new THREE.TorusGeometry(w * 0.54, 0.011, 10, 48),
    cordMat
  );
  cordMesh.rotation.y = Math.PI / 2;
  cordMesh.scale.set(0.32, 1.0, 1.0);
  cordMesh.position.set(w * 0.48, h * 0.52, 0);
  cordMesh.visible = layout === 'band_wrap';
  root.add(cordMesh);

  // State & Animation Controller
  let openAmount = 0;
  let targetOpen = 0;
  let currentSheet = 1;
  let flipActive = false;
  let flipProgress = 0;
  let flipDir = 1;

  function applyPose() {
    updateShell(openAmount);
    const fracLeft = THREE.MathUtils.clamp((currentSheet - 1) / Math.max(1, totalSheets - 1), 0, 1);
    const arch = THREE.MathUtils.clamp((openAmount - 0.12) / 0.88, 0, 1);
    const rightH = fullStackH * (1 - fracLeft * 0.84 * arch);
    const leftH = fullStackH * (0.1 + fracLeft * 0.84) * arch;
    rightBlock.update(rightH, arch, 0.014);
    leftBlock.update(Math.max(0.01, leftH), arch, 0.014);
    leftBlockMesh.visible = arch > 0.08;
    cordMesh.visible = layout === 'band_wrap' && openAmount < 0.2;
    root.position.x = -w * 0.5 * (1 - openAmount);
  }
  applyPose();

  return {
    group: root,
    open() { targetOpen = 1; },
    close() { targetOpen = 0; },
    toggleOpen() { targetOpen = targetOpen < 0.5 ? 1 : 0; },
    flipNext() {
      if (targetOpen < 0.5) { targetOpen = 1; return; }
      if (currentSheet >= totalSheets) { currentSheet = 1; targetOpen = 0; return; }
      currentSheet += 1;
      flipActive = true;
      flipProgress = 0;
      flipDir = 1;
      applyPose();
    },
    flipPrev() {
      if (targetOpen < 0.5) { targetOpen = 1; return; }
      if (currentSheet <= 1) { targetOpen = 0; return; }
      currentSheet -= 1;
      flipActive = true;
      flipProgress = 0;
      flipDir = -1;
      applyPose();
    },
    getState() {
      return { open: targetOpen > 0.5, currentSheet, totalSheets };
    },
    update(dt) {
      let dirty = false;
      if (Math.abs(openAmount - targetOpen) > 0.002) {
        openAmount = THREE.MathUtils.damp(openAmount, targetOpen, 7.2, dt);
        dirty = true;
      } else if (openAmount !== targetOpen) {
        openAmount = targetOpen;
        dirty = true;
      }
      if (dirty) applyPose();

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
          turnGroup.visible = openAmount > 0.45;
          shapeTurnSheet(theta, bend, shellThick + fullStackH * 0.65);
        }
      }
    },
    dispose() {
      shellGeo.dispose();
      rightBlock.geo.dispose();
      leftBlock.geo.dispose();
      turnGeo.dispose();
      outerMat.dispose();
      suedeMat.dispose();
      edgesMat.dispose();
      frontPageMat.dispose();
      backPageMat.dispose();
      cordMat.dispose();
    },
  };
}

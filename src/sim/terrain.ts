import * as THREE from 'three';
import { DAM_PROFILES, DamProfile } from './types';

function hash2D(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    val += amp * valueNoise(x * freq, z * freq);
    freq *= 2.05;
    amp *= 0.48;
  }
  return val;
}

/**
 * Computes exact ground elevation Y at world (x, z) parameterized by the active dam's
 * gorge clearance and downstream river half-width.
 */
export function groundHeightAt(
  x: number,
  z: number,
  gorgeClearHalfW = 23.5,
  riverHalfW = 26.0
): number {
  const absX = Math.abs(x);
  const riverCenterX = z > 18 ? Math.sin((z - 18) * 0.026) * 4.5 : 0;
  const distFromCenter = Math.abs(x - riverCenterX);

  const ridgeNoise = fbm(x * 0.024 + 4.1, z * 0.024 - 1.7);
  const detailNoise = (fbm(x * 0.09, z * 0.09) - 0.5) * 1.4;

  let h = 0;

  if (z < 0) {
    const upstreamOpen = Math.min(1, Math.abs(z) / 42);
    const flatBedHalfW = gorgeClearHalfW + upstreamOpen * 22;

    if (absX < flatBedHalfW) {
      const t = absX / flatBedHalfW;
      h = -4.2 + Math.pow(t, 4.0) * 6.0;
    } else {
      const slope = absX - flatBedHalfW;
      h = 1.8 + Math.min(38, Math.pow(slope, 1.08) * 0.85) + ridgeNoise * 11.0;
    }
  } else if (z <= 22) {
    const clearLeft = gorgeClearHalfW + (z / 22) * 2.5;
    const clearRight = gorgeClearHalfW + (z / 22) * 2.5 + (z > 4 ? 10.5 : 0);
    const clearHalfW = x > 0 ? clearRight : clearLeft;

    if (absX < clearHalfW) {
      const innerFlat = clearHalfW - 3.5;
      if (absX < innerFlat) {
        h = 0.15;
      } else {
        const t = (absX - innerFlat) / 3.5;
        h = 0.15 + Math.pow(t, 2.2) * 2.2;
      }
    } else {
      const slope = absX - clearHalfW;
      h = 2.35 + Math.min(38, slope * 0.9) + ridgeNoise * 10.5;
    }
  } else {
    const terraceOuterX = riverHalfW + 18.0;

    if (distFromCenter < riverHalfW) {
      const t = distFromCenter / riverHalfW;
      h = 0.0 + Math.pow(t, 3.6) * 2.45;
    } else if (distFromCenter < terraceOuterX) {
      const t = (distFromCenter - riverHalfW) / (terraceOuterX - riverHalfW);
      h = 2.45 + t * 1.15;
    } else {
      const slope = distFromCenter - terraceOuterX;
      h = 3.6 + Math.min(40, Math.pow(slope, 1.12) * 0.66) + ridgeNoise * 12.0;
    }
  }

  if (z > -12 && z < 16 && absX > gorgeClearHalfW + 5) {
    const damBulge = Math.exp(-Math.pow(z / 8.5, 2)) * 4.8;
    h += damBulge;
  }

  const noiseMask =
    z >= -6 && z <= 22 && absX < gorgeClearHalfW + 1.5
      ? 0.04
      : z > 22 && distFromCenter < riverHalfW + 15
        ? 0.14
        : z < -6 && absX < gorgeClearHalfW + 2
          ? 0.15
          : 1.0;

  return h + detailNoise * noiseMask;
}

export interface TerrainRig {
  group: THREE.Group;
  dispose: () => void;
}

export function createTerrainAndFoliage(
  profile: DamProfile = DAM_PROFILES.song_ba_ha
): TerrainRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const gorgeW = profile.gorgeClearHalfW;
  const riverW = profile.downstreamRiverHalfW;

  // 1. Main Valley Terrain Mesh (300 x 300m)
  const size = 300;
  const segs = 140;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const cRiverRock = new THREE.Color('#4d5754');
  const cWetShore = new THREE.Color('#696656');
  const cMeadow = new THREE.Color('#3f6b3a');
  const cForest = new THREE.Color('#274e2d');
  const cCliff = new THREE.Color('#5c6368');
  const cPeak = new THREE.Color('#747b80');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z, gorgeW, riverW);
    pos.setY(i, y);

    const hx = groundHeightAt(x + 1.5, z, gorgeW, riverW) - y;
    const hz = groundHeightAt(x, z + 1.5, gorgeW, riverW) - y;
    const slope = Math.sqrt(hx * hx + hz * hz) / 1.5;

    if (y < 1.5) {
      tmpColor.copy(cRiverRock);
    } else if (y < 2.6) {
      tmpColor.copy(cWetShore).lerp(cMeadow, (y - 1.5) / 1.1);
    } else if (slope > 0.72) {
      tmpColor.copy(cCliff).lerp(cPeak, Math.min(1, (y - 12) / 28));
    } else if (y < 12) {
      tmpColor.copy(cMeadow).lerp(cForest, Math.min(1, (y - 2.6) / 9.4));
    } else if (y < 26) {
      tmpColor.copy(cForest).lerp(cCliff, Math.min(1, (y - 12) / 16));
    } else {
      tmpColor.copy(cCliff).lerp(cPeak, Math.min(1, (y - 26) / 16));
    }

    const jitter = (hash2D(x * 0.7, z * 0.7) - 0.5) * 0.05;
    colors[i * 3] = Math.max(0, Math.min(1, tmpColor.r + jitter));
    colors[i * 3 + 1] = Math.max(0, Math.min(1, tmpColor.g + jitter));
    colors[i * 3 + 2] = Math.max(0, Math.min(1, tmpColor.b + jitter));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  disposables.push(geo);

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  disposables.push(terrainMat);

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // 2. Instanced Pine Trees
  const treePositions: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 680; i++) {
    const x = (hash2D(i * 1.13, 7.3) - 0.5) * 265;
    const z = (hash2D(i * 2.41, 19.7) - 0.5) * 265;

    if (Math.abs(z) < 20 && Math.abs(x) < profile.wingTotalHalfWidth + 4) continue;
    const y = groundHeightAt(x, z, gorgeW, riverW);
    if (z < 0 && y < profile.crestY + 0.3) continue;
    if (z >= 0 && y < 3.1) continue;
    if (z > 32 && z < 84 && Math.abs(x) < riverW + 17) continue;
    if (y > 34) continue;

    const hx = groundHeightAt(x + 1.2, z, gorgeW, riverW) - y;
    const hz = groundHeightAt(x, z + 1.2, gorgeW, riverW) - y;
    if (Math.sqrt(hx * hx + hz * hz) / 1.2 > 0.88) continue;

    treePositions.push({
      x,
      y,
      z,
      scale: 0.78 + hash2D(i * 3.1, 4.2) * 0.58,
      rot: hash2D(i * 5.7, 9.1) * Math.PI * 2,
    });
  }

  const treeCount = treePositions.length;
  if (treeCount > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.5, 6);
    trunkGeo.translate(0, 0.75, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#4c3424', roughness: 0.95 });

    const coneLowGeo = new THREE.ConeGeometry(1.35, 2.7, 7);
    coneLowGeo.translate(0, 2.35, 0);
    const coneMidGeo = new THREE.ConeGeometry(1.02, 2.3, 7);
    coneMidGeo.translate(0, 3.65, 0);
    const coneTopGeo = new THREE.ConeGeometry(0.65, 1.8, 7);
    coneTopGeo.translate(0, 4.8, 0);

    const foliageMat = new THREE.MeshStandardMaterial({
      color: '#255231',
      roughness: 0.85,
      metalness: 0.02,
    });

    disposables.push(trunkGeo, trunkMat, coneLowGeo, coneMidGeo, coneTopGeo, foliageMat);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const lowCones = new THREE.InstancedMesh(coneLowGeo, foliageMat, treeCount);
    const midCones = new THREE.InstancedMesh(coneMidGeo, foliageMat, treeCount);
    const topCones = new THREE.InstancedMesh(coneTopGeo, foliageMat, treeCount);

    trunks.castShadow = true;
    lowCones.castShadow = true;
    lowCones.receiveShadow = true;
    midCones.castShadow = true;
    topCones.castShadow = true;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    for (let i = 0; i < treeCount; i++) {
      const t = treePositions[i];
      dummy.position.set(t.x, t.y - 0.1, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();

      trunks.setMatrixAt(i, dummy.matrix);
      lowCones.setMatrixAt(i, dummy.matrix);
      midCones.setMatrixAt(i, dummy.matrix);
      topCones.setMatrixAt(i, dummy.matrix);

      const shade = 0.82 + hash2D(i * 4.3, 1.9) * 0.34;
      tint.setRGB(0.16 * shade, 0.38 * shade, 0.21 * shade);
      lowCones.setColorAt(i, tint);
      midCones.setColorAt(i, tint);
      topCones.setColorAt(i, tint);
    }

    trunks.instanceMatrix.needsUpdate = true;
    lowCones.instanceMatrix.needsUpdate = true;
    midCones.instanceMatrix.needsUpdate = true;
    topCones.instanceMatrix.needsUpdate = true;
    if (lowCones.instanceColor) lowCones.instanceColor.needsUpdate = true;
    if (midCones.instanceColor) midCones.instanceColor.needsUpdate = true;
    if (topCones.instanceColor) topCones.instanceColor.needsUpdate = true;

    trunks.computeBoundingSphere();
    lowCones.computeBoundingSphere();
    midCones.computeBoundingSphere();
    topCones.computeBoundingSphere();

    group.add(trunks, lowCones, midCones, topCones);
  }

  // 3. Instanced Riverbank Boulders
  const rockGeo = new THREE.DodecahedronGeometry(0.95, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#6e757a',
    roughness: 0.9,
    metalness: 0.05,
    flatShading: true,
  });
  disposables.push(rockGeo, rockMat);

  const rockCount = 110;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  const dummyRock = new THREE.Object3D();
  const rockTint = new THREE.Color();

  for (let i = 0; i < rockCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 22 + hash2D(i * 7.1, 2.3) * 95;
    const riverCenterX = Math.sin((z - 18) * 0.026) * 4.5;
    const x = riverCenterX + side * (riverW - 1.5 + hash2D(i * 3.7, 8.9) * 5.2);
    const y = groundHeightAt(x, z, gorgeW, riverW);

    const sx = 0.65 + hash2D(i * 1.9, 5.1) * 1.15;
    const sy = 0.45 + hash2D(i * 2.7, 6.2) * 0.7;
    const sz = 0.65 + hash2D(i * 4.4, 3.3) * 1.1;

    dummyRock.position.set(x, y - 0.15, z);
    dummyRock.rotation.set(
      hash2D(i, 1) * Math.PI,
      hash2D(i, 2) * Math.PI,
      hash2D(i, 3) * Math.PI
    );
    dummyRock.scale.set(sx, sy, sz);
    dummyRock.updateMatrix();
    rocks.setMatrixAt(i, dummyRock.matrix);

    const g = 0.48 + hash2D(i * 9.1, 1.2) * 0.22;
    rockTint.setRGB(g, g * 1.02, g * 1.04);
    rocks.setColorAt(i, rockTint);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);

  return {
    group,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

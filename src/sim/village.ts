import * as THREE from 'three';
import { groundHeightAt } from './terrain';
import { DAM_PROFILES, DamProfile } from './types';

export interface VillageRig {
  group: THREE.Group;
  updateFloodStatus: (floodDepth: number) => void;
  dispose: () => void;
}

/**
 * Builds a downstream riverside village positioned along the active dam's floodplain terraces.
 */
export function createDownstreamVillage(
  profile: DamProfile = DAM_PROFILES.song_ba_ha
): VillageRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.92 });
  const wallMats = [
    new THREE.MeshStandardMaterial({ color: '#e7e2d8', roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: '#dfd6c5', roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.82 }),
  ];
  const roofMats = [
    new THREE.MeshStandardMaterial({ color: '#9f3e2b', roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.76 }),
  ];
  const woodMat = new THREE.MeshStandardMaterial({ color: '#6b442a', roughness: 0.88 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });

  disposables.push(stoneMat, ...wallMats, ...roofMats, woodMat, windowMat);

  const plinthGeo = new THREE.BoxGeometry(3.8, 0.75, 3.2);
  const bodyGeo = new THREE.BoxGeometry(3.4, 2.2, 2.8);
  const roofGeo = new THREE.ConeGeometry(2.65, 1.75, 4);
  roofGeo.rotateY(Math.PI / 4);
  const chimneyGeo = new THREE.BoxGeometry(0.45, 1.3, 0.45);
  const winGeo = new THREE.BoxGeometry(0.6, 0.65, 0.12);
  disposables.push(plinthGeo, bodyGeo, roofGeo, chimneyGeo, winGeo);

  const bankBase = profile.downstreamRiverHalfW + 4.5;
  const gorgeW = profile.gorgeClearHalfW;
  const riverW = profile.downstreamRiverHalfW;

  const plots: Array<{ x: number; z: number; rotY: number; scale: number }> = [
    // Left bank village cluster
    { x: -(bankBase + 0.5), z: 40, rotY: 0.25, scale: 1.0 },
    { x: -(bankBase + 6.0), z: 46, rotY: -0.15, scale: 1.12 },
    { x: -(bankBase - 0.2), z: 53, rotY: 0.4, scale: 0.95 },
    { x: -(bankBase + 6.5), z: 60, rotY: 0.1, scale: 1.05 },
    { x: -(bankBase + 1.2), z: 68, rotY: -0.3, scale: 1.1 },
    // Right bank village cluster
    { x: bankBase + 1.0, z: 42, rotY: -0.35, scale: 1.05 },
    { x: bankBase + 6.3, z: 49, rotY: 0.18, scale: 0.95 },
    { x: bankBase + 0.3, z: 56, rotY: -0.2, scale: 1.15 },
    { x: bankBase + 6.7, z: 64, rotY: 0.35, scale: 1.0 },
    { x: bankBase + 1.7, z: 72, rotY: -0.1, scale: 1.08 },
  ];

  plots.forEach((plot, idx) => {
    const house = new THREE.Group();
    const groundY = groundHeightAt(plot.x, plot.z, gorgeW, riverW);

    const plinth = new THREE.Mesh(plinthGeo, stoneMat);
    plinth.position.y = 0.35;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    house.add(plinth);

    const body = new THREE.Mesh(bodyGeo, wallMats[idx % wallMats.length]);
    body.position.y = 1.8;
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    const roof = new THREE.Mesh(roofGeo, roofMats[idx % roofMats.length]);
    roof.position.y = 3.72;
    roof.scale.set(1.08, 1, 0.95);
    roof.castShadow = true;
    house.add(roof);

    const chimney = new THREE.Mesh(chimneyGeo, stoneMat);
    chimney.position.set(0.8, 4.0, -0.5);
    chimney.castShadow = true;
    house.add(chimney);

    const winFront = new THREE.Mesh(winGeo, windowMat);
    winFront.position.set(-0.7, 1.85, 1.42);
    house.add(winFront);

    const winFront2 = new THREE.Mesh(winGeo, windowMat);
    winFront2.position.set(0.7, 1.85, 1.42);
    house.add(winFront2);

    house.position.set(plot.x, groundY - 0.1, plot.z);
    house.rotation.y = plot.rotY;
    house.scale.setScalar(plot.scale);
    group.add(house);
  });

  // Wooden riverside fishing dock
  const dockGroup = new THREE.Group();
  const deckGeo = new THREE.BoxGeometry(3.2, 0.18, 4.8);
  const postGeo = new THREE.CylinderGeometry(0.11, 0.11, 2.2, 6);
  disposables.push(deckGeo, postGeo);

  const dockDeck = new THREE.Mesh(deckGeo, woodMat);
  dockDeck.position.set(0, 1.65, 0);
  dockDeck.castShadow = true;
  dockDeck.receiveShadow = true;
  dockGroup.add(dockDeck);

  for (const px of [-1.3, 1.3]) {
    for (const pz of [-2.0, 2.0]) {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(px, 0.85, pz);
      dockGroup.add(post);
    }
  }
  dockGroup.position.set(-(riverW - 1.2), 0.6, 48);
  dockGroup.rotation.y = Math.PI / 2;
  group.add(dockGroup);

  const updateFloodStatus = (floodDepth: number) => {
    if (floodDepth > 0.05) {
      windowMat.color.set('#fca5a5');
      windowMat.emissive.set('#ef4444');
      windowMat.emissiveIntensity = 1.2;
    } else {
      windowMat.color.set('#fef08a');
      windowMat.emissive.set('#f59e0b');
      windowMat.emissiveIntensity = 0.65;
    }
  };

  return {
    group,
    updateFloodStatus,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

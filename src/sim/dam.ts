import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { DAM_PROFILES, DamProfile, GateSpec } from './types';

export interface DamRig {
  group: THREE.Group;
  updateGates: (gateOpenPercents: number[], alertLevel: number, powerMW: number) => void;
  dispose: () => void;
}

/**
 * Dynamically builds the 3D concrete dam, spillway chutes, piers, gantry hoist,
 * multi-tier gates (surface, deep bottom sluices, and silt/construction outlets),
 * and hydroelectric powerhouse matching the selected DamProfile.
 */
export function createHydroelectricDam(
  textures: ProceduralTextureSet,
  profile: DamProfile = DAM_PROFILES.song_ba_ha
): DamRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.08,
    color: profile.concreteColor,
    roughness: 0.88,
    metalness: 0.04,
  });

  const darkConcreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.06,
    color: '#8a9198',
    roughness: 0.92,
    metalness: 0.05,
  });

  const steelGateMat = new THREE.MeshStandardMaterial({
    map: textures.steelGateMap,
    roughness: 0.42,
    metalness: 0.68,
  });

  const deepGateMat = new THREE.MeshStandardMaterial({
    color: '#1e3a5f',
    roughness: 0.35,
    metalness: 0.78,
  });

  const siltGateMat = new THREE.MeshStandardMaterial({
    color: '#5b3f2b',
    roughness: 0.45,
    metalness: 0.65,
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: '#25313d',
    roughness: 0.36,
    metalness: 0.82,
  });

  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: '#9fb0bd',
    roughness: 0.22,
    metalness: 0.9,
  });

  const yellowSafetyMat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    roughness: 0.45,
    metalness: 0.25,
  });

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    roughness: 0.85,
    metalness: 0.05,
  });

  const voidTunnelMat = new THREE.MeshStandardMaterial({
    color: '#09111a',
    roughness: 0.95,
    metalness: 0.1,
  });

  disposables.push(
    concreteMat,
    darkConcreteMat,
    steelGateMat,
    deepGateMat,
    siltGateMat,
    darkSteelMat,
    brushedSteelMat,
    yellowSafetyMat,
    asphaltMat,
    voidTunnelMat
  );

  const crestY = profile.crestY;
  const spillHalf = profile.spillwayHalfWidth;
  const wingOuter = profile.wingTotalHalfWidth;
  const wingDepth = Math.max(12, wingOuter - spillHalf);

  // ---------------------------------------------------------------------------
  // 1. Main Gravity Dam Wing Blocks (Left & Right Flanking Canyon Walls)
  // ---------------------------------------------------------------------------
  const damWingShape = new THREE.Shape();
  damWingShape.moveTo(-4.2, -4.5);
  damWingShape.lineTo(10.5, -0.5);
  damWingShape.lineTo(4.0, crestY);
  damWingShape.lineTo(-3.2, crestY);
  damWingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(damWingShape, {
    depth: wingDepth,
    bevelEnabled: true,
    bevelThickness: 0.15,
    bevelSize: 0.15,
    bevelSegments: 2,
  });
  wingGeo.rotateY(Math.PI / 2);
  disposables.push(wingGeo);

  const leftWing = new THREE.Mesh(wingGeo, concreteMat);
  leftWing.position.set(-wingOuter, 0, 0);
  leftWing.castShadow = true;
  leftWing.receiveShadow = true;
  group.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, concreteMat);
  rightWing.position.set(spillHalf, 0, 0);
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;
  group.add(rightWing);

  // ---------------------------------------------------------------------------
  // 2. Central Spillway Core / Weir Structure
  // ---------------------------------------------------------------------------
  const surfaceGates = profile.gates.filter((g) => g.kind === 'surface');
  const minSurfaceSill =
    surfaceGates.length > 0 ? Math.min(...surfaceGates.map((g) => g.sillY)) : 8.4;

  // For Hòa Bình, surface gates sit only on the right half while left half houses deep sluices
  const weirShape = new THREE.Shape();
  weirShape.moveTo(-4.2, -4.5);
  weirShape.lineTo(15.6, 0.2);
  weirShape.lineTo(15.6, 1.0);
  weirShape.quadraticCurveTo(8.0, 2.0, 1.4, minSurfaceSill);
  weirShape.lineTo(-3.2, minSurfaceSill);
  weirShape.closePath();

  const weirGeo = new THREE.ExtrudeGeometry(weirShape, {
    depth: spillHalf * 2,
    bevelEnabled: false,
  });
  weirGeo.rotateY(Math.PI / 2);
  disposables.push(weirGeo);

  const weirMesh = new THREE.Mesh(weirGeo, darkConcreteMat);
  weirMesh.position.set(-spillHalf, 0, 0);
  weirMesh.castShadow = true;
  weirMesh.receiveShadow = true;
  group.add(weirMesh);

  // For Hòa Bình: fill upper wall above the 6 left-side deep gates up to crestY
  if (profile.id === 'hoa_binh') {
    const leftUpperBlockGeo = new THREE.BoxGeometry(23.5, crestY - minSurfaceSill, 7.6);
    disposables.push(leftUpperBlockGeo);
    const leftUpperBlock = new THREE.Mesh(leftUpperBlockGeo, concreteMat);
    leftUpperBlock.position.set(-11.8, minSurfaceSill + (crestY - minSurfaceSill) / 2, -0.5);
    leftUpperBlock.castShadow = true;
    leftUpperBlock.receiveShadow = true;
    group.add(leftUpperBlock);
  }

  // Downstream Stilling Basin Apron
  const apronGeo = new THREE.BoxGeometry(spillHalf * 2 + 2.4, 1.2, 9.2);
  disposables.push(apronGeo);
  const apronMesh = new THREE.Mesh(apronGeo, darkConcreteMat);
  apronMesh.position.set(0, 0.3, 19.2);
  apronMesh.receiveShadow = true;
  group.add(apronMesh);

  // Concrete Baffle Blocks in stilling basin
  const baffleGeo = new THREE.BoxGeometry(0.9, 1.05, 1.15);
  disposables.push(baffleGeo);
  const baffleStep = profile.id === 'tam_hiep' ? 3.3 : 3.2;
  for (let bx = -spillHalf + 2; bx <= spillHalf - 2; bx += baffleStep) {
    const baffle = new THREE.Mesh(baffleGeo, concreteMat);
    baffle.position.set(bx, 0.95, 20.6);
    baffle.castShadow = true;
    baffle.receiveShadow = true;
    group.add(baffle);
  }

  // ---------------------------------------------------------------------------
  // 3. Surface Gate Dividing Piers & Training Walls
  // ---------------------------------------------------------------------------
  const pierGeo = new THREE.BoxGeometry(0.85, crestY - minSurfaceSill + 4.8, 10.2);
  const pierNoseGeo = new THREE.CylinderGeometry(0.425, 0.425, crestY - minSurfaceSill + 4.8, 8);
  const trainingWallGeo = new THREE.BoxGeometry(0.55, 3.3, 15.2);
  disposables.push(pierGeo, pierNoseGeo, trainingWallGeo);

  if (surfaceGates.length > 0) {
    const pitch =
      surfaceGates.length > 1 ? surfaceGates[1].x - surfaceGates[0].x : 3.4;
    const pierXs: number[] = [];
    for (let i = 0; i < surfaceGates.length; i++) {
      pierXs.push(surfaceGates[i].x - pitch / 2);
    }
    pierXs.push(surfaceGates[surfaceGates.length - 1].x + pitch / 2);

    const pierCenterY = minSurfaceSill + (crestY - minSurfaceSill) / 2 + 2.2;
    for (const px of pierXs) {
      const pier = new THREE.Mesh(pierGeo, concreteMat);
      pier.position.set(px, pierCenterY, 0.2);
      pier.castShadow = true;
      pier.receiveShadow = true;
      group.add(pier);

      const nose = new THREE.Mesh(pierNoseGeo, concreteMat);
      nose.position.set(px, pierCenterY, -4.8);
      nose.castShadow = true;
      group.add(nose);

      const wall = new THREE.Mesh(trainingWallGeo, darkConcreteMat);
      wall.position.set(px, 6.2, 8.6);
      wall.rotation.x = 0.45;
      wall.castShadow = true;
      group.add(wall);
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Crest Roadway Deck, Parapets & Overhead Gantry Hoist Bridge
  // ---------------------------------------------------------------------------
  const totalWidth = wingOuter * 2;
  const roadGeo = new THREE.BoxGeometry(totalWidth, 0.25, 4.4);
  const parapetGeo = new THREE.BoxGeometry(totalWidth, 0.85, 0.4);
  disposables.push(roadGeo, parapetGeo);

  const roadMesh = new THREE.Mesh(roadGeo, asphaltMat);
  roadMesh.position.set(0, crestY + 0.08, 0.4);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const frontParapet = new THREE.Mesh(parapetGeo, concreteMat);
  frontParapet.position.set(0, crestY + 0.45, 2.7);
  frontParapet.castShadow = true;
  group.add(frontParapet);

  const backParapet = new THREE.Mesh(parapetGeo, concreteMat);
  backParapet.position.set(0, crestY + 0.45, -1.9);
  backParapet.castShadow = true;
  group.add(backParapet);

  if (surfaceGates.length > 0) {
    const minGx = Math.min(...surfaceGates.map((g) => g.x));
    const maxGx = Math.max(...surfaceGates.map((g) => g.x));
    const gantrySpan = maxGx - minGx + 5.2;
    const gantryMidX = (minGx + maxGx) / 2;

    const gantryBeamGeo = new THREE.BoxGeometry(gantrySpan, 1.35, 3.2);
    const gantryRoofGeo = new THREE.BoxGeometry(gantrySpan + 0.8, 0.35, 3.8);
    disposables.push(gantryBeamGeo, gantryRoofGeo);

    const gantryBeam = new THREE.Mesh(gantryBeamGeo, darkSteelMat);
    gantryBeam.position.set(gantryMidX, crestY + 4.7, -0.6);
    gantryBeam.castShadow = true;
    group.add(gantryBeam);

    const gantryRoof = new THREE.Mesh(gantryRoofGeo, yellowSafetyMat);
    gantryRoof.position.set(gantryMidX, crestY + 5.5, -0.6);
    gantryRoof.castShadow = true;
    group.add(gantryRoof);
  }

  // Streetlight poles along dam crest wings
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 3.4, 8);
  const lampHeadGeo = new THREE.BoxGeometry(0.55, 0.18, 0.3);
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#fbbf24',
    emissiveIntensity: 0.7,
  });
  disposables.push(poleGeo, lampHeadGeo, lampGlowMat);

  for (let lx = -wingOuter + 5; lx <= wingOuter - 5; lx += 8.0) {
    if (Math.abs(lx) < spillHalf + 1.5) continue;
    const pole = new THREE.Mesh(poleGeo, darkSteelMat);
    pole.position.set(lx, crestY + 1.7, 2.35);
    group.add(pole);

    const head = new THREE.Mesh(lampHeadGeo, lampGlowMat);
    head.position.set(lx, crestY + 3.4, 2.1);
    group.add(head);
  }

  // ---------------------------------------------------------------------------
  // 5. All Spillway Gates (Surface Lift Gates + Deep/Bottom & Silt Sluices)
  // ---------------------------------------------------------------------------
  const pistonRodGeo = new THREE.CylinderGeometry(0.08, 0.08, 6.0, 6);
  const hoistMotorGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.9, 8);
  hoistMotorGeo.rotateZ(Math.PI / 2);
  const beaconGeo = new THREE.SphereGeometry(0.18, 8, 8);
  disposables.push(pistonRodGeo, hoistMotorGeo, beaconGeo);

  interface GateAssembly {
    spec: GateSpec;
    leafGroup: THREE.Group;
    leftPiston?: THREE.Mesh;
    rightPiston?: THREE.Mesh;
    beaconMat: THREE.MeshStandardMaterial;
    baseY: number;
    maxLift: number;
  }

  const gateAssemblies: GateAssembly[] = [];

  for (const spec of profile.gates) {
    const beaconMat = new THREE.MeshStandardMaterial({
      color: '#22c55e',
      emissive: '#16a34a',
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    disposables.push(beaconMat);

    if (spec.kind === 'surface') {
      const leafGeo = new THREE.BoxGeometry(spec.width, spec.height, 0.62);
      const ribGeo = new THREE.BoxGeometry(spec.width + 0.08, 0.2, 0.78);
      const guideGeo = new THREE.BoxGeometry(0.2, 10.6, 0.82);
      disposables.push(leafGeo, ribGeo, guideGeo);

      const leftGuide = new THREE.Mesh(guideGeo, darkSteelMat);
      leftGuide.position.set(spec.x - spec.width / 2 - 0.1, spec.sillY + 5.3, -0.6);
      group.add(leftGuide);

      const rightGuide = new THREE.Mesh(guideGeo, darkSteelMat);
      rightGuide.position.set(spec.x + spec.width / 2 + 0.1, spec.sillY + 5.3, -0.6);
      group.add(rightGuide);

      const winch = new THREE.Mesh(hoistMotorGeo, brushedSteelMat);
      winch.position.set(spec.x, crestY + 5.9, -0.6);
      group.add(winch);

      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(spec.x, crestY + 5.2, 1.05);
      group.add(beacon);

      const baseY = spec.sillY + spec.height / 2;
      const leafGroup = new THREE.Group();
      leafGroup.position.set(spec.x, baseY, -0.6);

      const leafMesh = new THREE.Mesh(leafGeo, steelGateMat);
      leafMesh.castShadow = true;
      leafMesh.receiveShadow = true;
      leafGroup.add(leafMesh);

      for (let ry = -1.6; ry <= 1.8; ry += 1.15) {
        const rib = new THREE.Mesh(ribGeo, darkSteelMat);
        rib.position.set(0, ry, 0.08);
        leafGroup.add(rib);
      }

      const pistonOffset = spec.width * 0.32;
      const leftPiston = new THREE.Mesh(pistonRodGeo, brushedSteelMat);
      leftPiston.position.set(-pistonOffset, 5.2, 0);
      leafGroup.add(leftPiston);

      const rightPiston = new THREE.Mesh(pistonRodGeo, brushedSteelMat);
      rightPiston.position.set(pistonOffset, 5.2, 0);
      leafGroup.add(rightPiston);

      group.add(leafGroup);
      gateAssemblies.push({
        spec,
        leafGroup,
        leftPiston,
        rightPiston,
        beaconMat,
        baseY,
        maxLift: spec.height * 0.88,
      });
    } else {
      // Deep Bottom Sluice or Silt/Construction Sluice Outlet on downstream wall face
      const zFace = spec.kind === 'deep' ? 4.4 : 8.1;
      const frameGeo = new THREE.BoxGeometry(spec.width + 0.45, spec.height + 0.45, 0.65);
      const tunnelGeo = new THREE.BoxGeometry(spec.width, spec.height, 0.8);
      const doorGeo = new THREE.BoxGeometry(spec.width, spec.height, 0.35);
      disposables.push(frameGeo, tunnelGeo, doorGeo);

      const centerY = spec.sillY + spec.height / 2;

      const frame = new THREE.Mesh(frameGeo, darkSteelMat);
      frame.position.set(spec.x, centerY, zFace);
      group.add(frame);

      const tunnelVoid = new THREE.Mesh(tunnelGeo, voidTunnelMat);
      tunnelVoid.position.set(spec.x, centerY, zFace + 0.05);
      group.add(tunnelVoid);

      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(spec.x, centerY + spec.height / 2 + 0.42, zFace + 0.35);
      group.add(beacon);

      const leafGroup = new THREE.Group();
      leafGroup.position.set(spec.x, centerY, zFace + 0.35);
      const doorMesh = new THREE.Mesh(
        doorGeo,
        spec.kind === 'deep' ? deepGateMat : siltGateMat
      );
      doorMesh.castShadow = true;
      leafGroup.add(doorMesh);
      group.add(leafGroup);

      gateAssemblies.push({
        spec,
        leafGroup,
        beaconMat,
        baseY: centerY,
        maxLift: spec.height * 0.95,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Hydroelectric Powerhouse, Penstocks, Intake Towers & HV Pylons
  // ---------------------------------------------------------------------------
  const powerhouseGroup = new THREE.Group();
  const hallWidth = profile.id === 'tam_hiep' ? 18.0 : 12.6;
  const hallGeo = new THREE.BoxGeometry(hallWidth, 5.6, 8.6);
  const hallRoofGeo = new THREE.BoxGeometry(hallWidth + 0.6, 0.55, 9.2);
  const penstockGeo = new THREE.CylinderGeometry(0.75, 0.75, 14.0, 14);
  const flangeGeo = new THREE.TorusGeometry(0.84, 0.08, 8, 14);
  const intakeGeo = new THREE.BoxGeometry(2.0, crestY - 4.5, 2.2);
  const transformerGeo = new THREE.BoxGeometry(2.0, 2.2, 1.6);

  disposables.push(hallGeo, hallRoofGeo, penstockGeo, flangeGeo, intakeGeo, transformerGeo);

  const phX = profile.powerhouseX;
  const turbineHall = new THREE.Mesh(hallGeo, concreteMat);
  turbineHall.position.set(phX, 2.9, 10.6);
  turbineHall.castShadow = true;
  turbineHall.receiveShadow = true;
  powerhouseGroup.add(turbineHall);

  const hallRoof = new THREE.Mesh(hallRoofGeo, darkSteelMat);
  hallRoof.position.set(phX, 5.9, 10.6);
  hallRoof.castShadow = true;
  powerhouseGroup.add(hallRoof);

  const turbineGlowMat = new THREE.MeshStandardMaterial({
    color: '#0ea5e9',
    emissive: '#0284c7',
    emissiveIntensity: 1.0,
    roughness: 0.25,
  });
  disposables.push(turbineGlowMat);
  const statusStripGeo = new THREE.BoxGeometry(hallWidth - 1.8, 0.35, 0.2);
  disposables.push(statusStripGeo);
  const statusStrip = new THREE.Mesh(statusStripGeo, turbineGlowMat);
  statusStrip.position.set(phX, 4.9, 14.95);
  powerhouseGroup.add(statusStrip);

  const penstockCount = profile.id === 'tam_hiep' ? 5 : 3;
  const penstockSpacing = profile.id === 'tam_hiep' ? 3.2 : 3.6;
  const startPenX = phX - ((penstockCount - 1) / 2) * penstockSpacing;

  for (let p = 0; p < penstockCount; p++) {
    const px = startPenX + p * penstockSpacing;

    const penstock = new THREE.Mesh(penstockGeo, darkSteelMat);
    penstock.position.set(px, 7.0, 6.2);
    penstock.rotation.x = 0.92;
    penstock.castShadow = true;
    powerhouseGroup.add(penstock);

    for (let f = -3; f <= 3; f += 3) {
      const flange = new THREE.Mesh(flangeGeo, brushedSteelMat);
      flange.position.set(px, 7.0 - f * 0.6, 6.2 + f * 0.78);
      flange.rotation.x = 0.92 + Math.PI / 2;
      powerhouseGroup.add(flange);
    }

    const intake = new THREE.Mesh(intakeGeo, darkConcreteMat);
    intake.position.set(px, crestY - 4.0, -4.4);
    intake.castShadow = true;
    powerhouseGroup.add(intake);

    const trans = new THREE.Mesh(transformerGeo, brushedSteelMat);
    trans.position.set(px, 7.2, 9.2);
    trans.castShadow = true;
    powerhouseGroup.add(trans);
  }

  // High-Voltage Transmission Pylon
  const pylonGroup = new THREE.Group();
  const pylonLegGeo = new THREE.CylinderGeometry(0.18, 0.32, 11.5, 6);
  const crossArmGeo = new THREE.BoxGeometry(6.8, 0.28, 0.32);
  disposables.push(pylonLegGeo, crossArmGeo);

  const pylonMast = new THREE.Mesh(pylonLegGeo, brushedSteelMat);
  pylonMast.position.set(0, 5.75, 0);
  pylonMast.castShadow = true;
  pylonGroup.add(pylonMast);

  const arm1 = new THREE.Mesh(crossArmGeo, brushedSteelMat);
  arm1.position.set(0, 9.8, 0);
  pylonGroup.add(arm1);

  const arm2 = new THREE.Mesh(crossArmGeo, brushedSteelMat);
  arm2.position.set(0, 7.8, 0);
  arm2.scale.set(0.8, 1, 1);
  pylonGroup.add(arm2);

  pylonGroup.position.set(Math.min(wingOuter - 4, phX + 12), crestY - 0.3, 6.5);
  powerhouseGroup.add(pylonGroup);

  group.add(powerhouseGroup);

  // ---------------------------------------------------------------------------
  // Per-frame Gate & Beacon Animation Update
  // ---------------------------------------------------------------------------
  const updateGates = (
    gateOpenPercents: number[],
    alertLevel: number,
    powerMW: number
  ) => {
    for (let i = 0; i < gateAssemblies.length; i++) {
      const gate = gateAssemblies[i];
      const openFrac = THREE.MathUtils.clamp((gateOpenPercents[i] ?? 0) / 100, 0, 1);
      gate.leafGroup.position.y = gate.baseY + openFrac * gate.maxLift;

      if (gate.leftPiston && gate.rightPiston) {
        const pistonVisibleScale = Math.max(0.25, 1.0 - openFrac * 0.72);
        gate.leftPiston.scale.y = pistonVisibleScale;
        gate.rightPiston.scale.y = pistonVisibleScale;
      }

      if (alertLevel >= 2) {
        gate.beaconMat.color.set('#ef4444');
        gate.beaconMat.emissive.set('#dc2626');
        gate.beaconMat.emissiveIntensity = 1.6;
      } else if (openFrac > 0.03) {
        gate.beaconMat.color.set('#f59e0b');
        gate.beaconMat.emissive.set('#d97706');
        gate.beaconMat.emissiveIntensity = 1.25;
      } else {
        gate.beaconMat.color.set('#22c55e');
        gate.beaconMat.emissive.set('#16a34a');
        gate.beaconMat.emissiveIntensity = 0.7;
      }
    }

    const powerNorm = THREE.MathUtils.clamp(powerMW / profile.maxPowerMW, 0, 1);
    turbineGlowMat.emissiveIntensity = 0.25 + powerNorm * 1.4;
  };

  return {
    group,
    updateGates,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

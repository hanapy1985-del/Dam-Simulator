import * as THREE from 'three';
import { DamProfile, GateSpec } from './types';

const SPILLWAY_PARTICLE_COUNT = 10000;
const TAILRACE_PARTICLE_COUNT = 480;
const RAIN_COUNT = 1800;

export interface ParticleRig {
  group: THREE.Group;
  update: (
    dt: number,
    profile: DamProfile,
    reservoirY: number,
    downstreamY: number,
    gateActuals: number[],
    turbineLoad: number,
    rainIntensity: number
  ) => void;
  reset: () => void;
  dispose: () => void;
}

/**
 * Multi-tier hydraulic particle system supporting up to 77 spillway gates:
 * - Surface gates: spill down the sloped ogee chute.
 * - Deep bottom sluice gates: blast pressurized horizontal jets from lower dam wall.
 * - Silt/construction outlets: discharge fast low-apron aerated spray.
 */
export function createParticleSystems(particleSprite: THREE.CanvasTexture): ParticleRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const positions = new Float32Array(SPILLWAY_PARTICLE_COUNT * 3);
  const colors = new Float32Array(SPILLWAY_PARTICLE_COUNT * 3);
  const sizes = new Float32Array(SPILLWAY_PARTICLE_COUNT);
  const alphas = new Float32Array(SPILLWAY_PARTICLE_COUNT);

  const velocities = new Float32Array(SPILLWAY_PARTICLE_COUNT * 3);
  const ages = new Float32Array(SPILLWAY_PARTICLE_COUNT);
  const maxAges = new Float32Array(SPILLWAY_PARTICLE_COUNT);
  const splashed = new Uint8Array(SPILLWAY_PARTICLE_COUNT);
  const isDeepJet = new Uint8Array(SPILLWAY_PARTICLE_COUNT);

  for (let i = 0; i < SPILLWAY_PARTICLE_COUNT; i++) {
    positions[i * 3 + 1] = -999;
    ages[i] = 99;
    maxAges[i] = 1;
    alphas[i] = 0;
    sizes[i] = 1.0;
  }

  const spillGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const colAttr = new THREE.BufferAttribute(colors, 3);
  const sizeAttr = new THREE.BufferAttribute(sizes, 1);
  const alphaAttr = new THREE.BufferAttribute(alphas, 1);

  posAttr.setUsage(THREE.DynamicDrawUsage);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);

  spillGeo.setAttribute('position', posAttr);
  spillGeo.setAttribute('aColor', colAttr);
  spillGeo.setAttribute('aSize', sizeAttr);
  spillGeo.setAttribute('aAlpha', alphaAttr);
  disposables.push(spillGeo);

  const spillMat = new THREE.ShaderMaterial({
    uniforms: {
      uSprite: { value: particleSprite },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * (360.0 / max(1.0, -mvPosition.z)), 2.0, 54.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uSprite;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha <= 0.01) discard;
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        float a = tex.a * vAlpha;
        if (a <= 0.02) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  disposables.push(spillMat);

  const spillwayPoints = new THREE.Points(spillGeo, spillMat);
  spillwayPoints.frustumCulled = false;
  group.add(spillwayPoints);

  // Turbine Tailrace Particles
  const tailPos = new Float32Array(TAILRACE_PARTICLE_COUNT * 3);
  const tailCol = new Float32Array(TAILRACE_PARTICLE_COUNT * 3);
  const tailSize = new Float32Array(TAILRACE_PARTICLE_COUNT);
  const tailAlpha = new Float32Array(TAILRACE_PARTICLE_COUNT);
  const tailVel = new Float32Array(TAILRACE_PARTICLE_COUNT * 3);
  const tailAge = new Float32Array(TAILRACE_PARTICLE_COUNT);

  for (let i = 0; i < TAILRACE_PARTICLE_COUNT; i++) {
    tailPos[i * 3 + 1] = -999;
    tailAge[i] = 99;
    tailAlpha[i] = 0;
  }

  const tailGeo = new THREE.BufferGeometry();
  const tailPosAttr = new THREE.BufferAttribute(tailPos, 3);
  const tailColAttr = new THREE.BufferAttribute(tailCol, 3);
  const tailSizeAttr = new THREE.BufferAttribute(tailSize, 1);
  const tailAlphaAttr = new THREE.BufferAttribute(tailAlpha, 1);
  tailPosAttr.setUsage(THREE.DynamicDrawUsage);
  tailColAttr.setUsage(THREE.DynamicDrawUsage);
  tailSizeAttr.setUsage(THREE.DynamicDrawUsage);
  tailAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  tailGeo.setAttribute('position', tailPosAttr);
  tailGeo.setAttribute('aColor', tailColAttr);
  tailGeo.setAttribute('aSize', tailSizeAttr);
  tailGeo.setAttribute('aAlpha', tailAlphaAttr);
  disposables.push(tailGeo);

  const tailPoints = new THREE.Points(tailGeo, spillMat);
  tailPoints.frustumCulled = false;
  group.add(tailPoints);

  // Storm Rain Streaks
  const rainPos = new Float32Array(RAIN_COUNT * 2 * 3);
  const rainBase = new Float32Array(RAIN_COUNT * 3);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainBase[i * 3] = (Math.random() - 0.5) * 180;
    rainBase[i * 3 + 1] = Math.random() * 58;
    rainBase[i * 3 + 2] = (Math.random() - 0.5) * 180;
  }
  const rainGeo = new THREE.BufferGeometry();
  const rainAttr = new THREE.BufferAttribute(rainPos, 3);
  rainAttr.setUsage(THREE.DynamicDrawUsage);
  rainGeo.setAttribute('position', rainAttr);
  disposables.push(rainGeo);

  const rainMat = new THREE.LineBasicMaterial({
    color: '#cbd5e1',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  disposables.push(rainMat);

  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  group.add(rainLines);

  const cDeepBlue = new THREE.Color('#095688');
  const cMidAqua = new THREE.Color('#47bddb');
  const cWhiteFoam = new THREE.Color('#f4fbff');
  const tmpColor = new THREE.Color();

  let spawnCursor = 0;
  let tailCursor = 0;

  const spawnSpillParticle = (spec: GateSpec, openFrac: number, headHeight: number) => {
    const idx = spawnCursor;
    spawnCursor = (spawnCursor + 1) % SPILLWAY_PARTICLE_COUNT;
    const i3 = idx * 3;
    const spreadX = (Math.random() - 0.5) * Math.max(0.6, spec.width - 0.3);

    if (spec.kind === 'surface') {
      positions[i3] = spec.x + spreadX;
      positions[i3 + 1] = spec.sillY + 0.15 + Math.random() * Math.min(2.1, openFrac * 2.0);
      positions[i3 + 2] = 0.55 + Math.random() * 0.55;

      const jetSpeed =
        (5.0 + Math.sqrt(Math.max(0.2, headHeight)) * 3.3) * (0.45 + 0.65 * openFrac);
      velocities[i3] = (Math.random() - 0.5) * 0.9;
      velocities[i3 + 1] = -1.8 - Math.random() * 1.4;
      velocities[i3 + 2] = jetSpeed + (Math.random() - 0.5) * 1.4;
      isDeepJet[idx] = 0;
    } else if (spec.kind === 'deep') {
      // Submerged deep outlet blasts high-pressure horizontal arc jet!
      positions[i3] = spec.x + spreadX;
      positions[i3 + 1] = spec.sillY + Math.random() * spec.height * Math.max(0.25, openFrac);
      positions[i3 + 2] = 4.9 + Math.random() * 0.4;

      const jetSpeed =
        (8.5 + Math.sqrt(Math.max(0.5, headHeight)) * 3.9) * (0.55 + 0.55 * openFrac);
      velocities[i3] = (Math.random() - 0.5) * 1.1;
      velocities[i3 + 1] = 1.6 + Math.random() * 1.4; // slight upward flip-bucket spray
      velocities[i3 + 2] = jetSpeed + (Math.random() - 0.5) * 1.8;
      isDeepJet[idx] = 1;
    } else {
      // Lower silt/construction outlet
      positions[i3] = spec.x + spreadX;
      positions[i3 + 1] = spec.sillY + Math.random() * spec.height * 0.7;
      positions[i3 + 2] = 8.5 + Math.random() * 0.4;

      const jetSpeed =
        (7.5 + Math.sqrt(Math.max(0.5, headHeight)) * 3.2) * (0.55 + 0.55 * openFrac);
      velocities[i3] = (Math.random() - 0.5) * 1.0;
      velocities[i3 + 1] = 0.8 + Math.random() * 1.1;
      velocities[i3 + 2] = jetSpeed;
      isDeepJet[idx] = 1;
    }

    ages[idx] = 0;
    maxAges[idx] = 1.9 + Math.random() * 1.1;
    splashed[idx] = 0;

    colors[i3] = cDeepBlue.r;
    colors[i3 + 1] = cDeepBlue.g;
    colors[i3 + 2] = cDeepBlue.b;

    sizes[idx] = (spec.kind === 'silt' ? 0.75 : 0.98) + openFrac * 0.65;
    alphas[idx] = 0.88;
  };

  const update = (
    dt: number,
    profile: DamProfile,
    reservoirY: number,
    downstreamY: number,
    gateActuals: number[],
    turbineLoad: number,
    rainIntensity: number
  ) => {
    const clampedDt = Math.min(dt, 0.05);

    // Budget spawns cleanly across active gates regardless of 12 or 77 gates
    let activeGates = 0;
    for (let g = 0; g < profile.gates.length; g++) {
      if ((gateActuals[g] ?? 0) > 1) activeGates++;
    }
    const perGateScale = activeGates > 18 ? 18 / activeGates : 1;

    for (let g = 0; g < profile.gates.length; g++) {
      const spec = profile.gates[g];
      const openFrac = (gateActuals[g] ?? 0) / 100;
      if (openFrac <= 0.01) continue;

      const head = reservoirY - spec.sillY;
      if (head <= 0.08) continue;

      const rawCount = openFrac * (4.6 + head * 0.75) * (clampedDt * 60) * perGateScale;
      const spawnCount = Math.max(rawCount > 0.25 ? 1 : 0, Math.floor(rawCount));
      for (let s = 0; s < spawnCount; s++) {
        spawnSpillParticle(spec, openFrac, head);
      }
    }

    const gravity = 19.2;
    for (let i = 0; i < SPILLWAY_PARTICLE_COUNT; i++) {
      const age = ages[i];
      const life = maxAges[i];
      if (age >= life) {
        alphas[i] = 0;
        continue;
      }

      const i3 = i * 3;
      ages[i] = age + clampedDt;

      velocities[i3 + 1] -= gravity * clampedDt;
      velocities[i3] *= 1 - 0.22 * clampedDt;
      velocities[i3 + 2] *= 1 - 0.12 * clampedDt;

      let px = positions[i3] + velocities[i3] * clampedDt;
      let py = positions[i3 + 1] + velocities[i3 + 1] * clampedDt;
      let pz = positions[i3 + 2] + velocities[i3 + 2] * clampedDt;

      if (isDeepJet[i] === 0 && pz > 1.0 && pz < 15.2) {
        const t = (pz - 1.0) / 14.2;
        const chuteY = 8.4 * Math.pow(1 - t, 1.45) + 0.9;
        if (py < chuteY + 0.25) {
          py = chuteY + 0.25;
          if (velocities[i3 + 1] < -2.0) {
            velocities[i3 + 2] += Math.abs(velocities[i3 + 1]) * 0.14;
            velocities[i3 + 1] = -velocities[i3 + 1] * 0.08 - 1.5;
          }
        }
      }

      if (py <= downstreamY + 0.15 && splashed[i] === 0) {
        splashed[i] = 1;
        py = downstreamY + 0.18;
        velocities[i3] = (Math.random() - 0.5) * 7.5;
        velocities[i3 + 1] = 2.6 + Math.random() * 4.8;
        velocities[i3 + 2] = velocities[i3 + 2] * 0.35 + Math.random() * 3.0;
        sizes[i] = 2.1 + Math.random() * 1.8;
      } else if (splashed[i] === 1 && py < downstreamY + 0.05) {
        py = downstreamY + 0.05;
        velocities[i3 + 1] *= -0.15;
        velocities[i3 + 2] *= 0.95;
      }

      positions[i3] = px;
      positions[i3 + 1] = py;
      positions[i3 + 2] = pz;

      const normAge = ages[i] / life;
      if (splashed[i] === 1) {
        colors[i3] = cWhiteFoam.r;
        colors[i3 + 1] = cWhiteFoam.g;
        colors[i3 + 2] = cWhiteFoam.b;
        sizes[i] += clampedDt * 1.9;
        alphas[i] = Math.max(0, 0.72 * (1 - normAge));
      } else {
        const aerate = THREE.MathUtils.clamp((8.6 - py) / 6.2 + normAge * 0.65, 0, 1);
        if (aerate < 0.5) {
          tmpColor.copy(cDeepBlue).lerp(cMidAqua, aerate * 2);
        } else {
          tmpColor.copy(cMidAqua).lerp(cWhiteFoam, (aerate - 0.5) * 2);
        }
        colors[i3] = tmpColor.r;
        colors[i3 + 1] = tmpColor.g;
        colors[i3 + 2] = tmpColor.b;
        sizes[i] += clampedDt * 0.95;
        alphas[i] = 0.88 * (1 - normAge * 0.25);
      }
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;

    // Turbine Tailrace Particles positioned dynamically around powerhouseX
    const turbFrac = turbineLoad / 100;
    const penCount = profile.id === 'tam_hiep' ? 5 : 3;
    const penSpacing = profile.id === 'tam_hiep' ? 3.2 : 3.6;
    const startPenX = profile.powerhouseX - ((penCount - 1) / 2) * penSpacing;

    if (turbFrac > 0.04 && reservoirY > profile.reservoirMinY + 0.4) {
      const tSpawns = Math.max(1, Math.floor(turbFrac * 6 * (clampedDt * 60)));
      for (let s = 0; s < tSpawns; s++) {
        const idx = tailCursor;
        tailCursor = (tailCursor + 1) % TAILRACE_PARTICLE_COUNT;
        const i3 = idx * 3;
        const penstockX = startPenX + (s % penCount) * penSpacing + (Math.random() - 0.5) * 1.1;
        tailPos[i3] = penstockX;
        tailPos[i3 + 1] = downstreamY + 0.25 + Math.random() * 0.3;
        tailPos[i3 + 2] = 15.1;

        tailVel[i3] = (Math.random() - 0.5) * 1.8;
        tailVel[i3 + 1] = 0.6 + Math.random() * 1.2;
        tailVel[i3 + 2] = 4.5 + turbFrac * 5.0;

        tailAge[idx] = 0;
        tailSize[idx] = 1.4 + turbFrac * 1.2;
        tailAlpha[idx] = 0.7;

        tailCol[i3] = 0.78;
        tailCol[i3 + 1] = 0.94;
        tailCol[i3 + 2] = 0.99;
      }
    }

    for (let i = 0; i < TAILRACE_PARTICLE_COUNT; i++) {
      if (tailAge[i] >= 1.4) {
        tailAlpha[i] = 0;
        continue;
      }
      const i3 = i * 3;
      tailAge[i] += clampedDt;
      tailVel[i3 + 1] -= 4.5 * clampedDt;
      tailPos[i3] += tailVel[i3] * clampedDt;
      tailPos[i3 + 1] = Math.max(downstreamY + 0.1, tailPos[i3 + 1] + tailVel[i3 + 1] * clampedDt);
      tailPos[i3 + 2] += tailVel[i3 + 2] * clampedDt;
      tailSize[i] += clampedDt * 1.4;
      tailAlpha[i] = Math.max(0, 0.65 * (1 - tailAge[i] / 1.4));
    }

    tailPosAttr.needsUpdate = true;
    tailColAttr.needsUpdate = true;
    tailSizeAttr.needsUpdate = true;
    tailAlphaAttr.needsUpdate = true;

    // Storm Rain Streaks
    if (rainIntensity > 0.02) {
      rainLines.visible = true;
      rainMat.opacity = rainIntensity * 0.42;
      const fallSpeed = 48.0 * clampedDt;
      const windX = -6.5 * clampedDt;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const i3 = i * 3;
        rainBase[i3] += windX;
        rainBase[i3 + 1] -= fallSpeed;
        if (rainBase[i3 + 1] < 0) {
          rainBase[i3 + 1] = 54 + Math.random() * 8;
          rainBase[i3] = (Math.random() - 0.5) * 180;
        }
        const i6 = i * 6;
        rainPos[i6] = rainBase[i3];
        rainPos[i6 + 1] = rainBase[i3 + 1];
        rainPos[i6 + 2] = rainBase[i3 + 2];

        rainPos[i6 + 3] = rainBase[i3] - 0.25;
        rainPos[i6 + 4] = rainBase[i3 + 1] - 1.8;
        rainPos[i6 + 5] = rainBase[i3 + 2];
      }
      rainAttr.needsUpdate = true;
    } else {
      rainLines.visible = false;
    }
  };

  const reset = () => {
    for (let i = 0; i < SPILLWAY_PARTICLE_COUNT; i++) {
      ages[i] = 99;
      alphas[i] = 0;
      positions[i * 3 + 1] = -999;
    }
    for (let i = 0; i < TAILRACE_PARTICLE_COUNT; i++) {
      tailAge[i] = 99;
      tailAlpha[i] = 0;
      tailPos[i * 3 + 1] = -999;
    }
    posAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    tailPosAttr.needsUpdate = true;
    tailAlphaAttr.needsUpdate = true;
  };

  return {
    group,
    update,
    reset,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

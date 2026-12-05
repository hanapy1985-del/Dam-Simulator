import * as THREE from 'three';
import { DAM_CONSTANTS } from './types';

export interface WaterRig {
  group: THREE.Group;
  update: (
    elapsed: number,
    reservoirY: number,
    downstreamY: number,
    stormIntensity: number,
    dischargeNorm: number,
    maxSafeY: number
  ) => void;
  dispose: () => void;
}

export function createWaterSystem(): WaterRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // ---------------------------------------------------------------------------
  // 1. Upstream Reservoir Water (PBR MeshStandardMaterial + onBeforeCompile Waves)
  // ---------------------------------------------------------------------------
  const resGeo = new THREE.PlaneGeometry(190, 128, 84, 84);
  resGeo.rotateX(-Math.PI / 2);
  disposables.push(resGeo);

  const resUniforms = {
    uTime: { value: 0 },
    uStorm: { value: 0 },
    uDrawdown: { value: 0 },
  };

  const resMat = new THREE.MeshStandardMaterial({
    color: '#0e587a',
    roughness: 0.09,
    metalness: 0.25,
    envMapIntensity: 1.45,
    transparent: true,
    opacity: 0.9,
  });

  resMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = resUniforms.uTime;
    shader.uniforms.uStorm = resUniforms.uStorm;
    shader.uniforms.uDrawdown = resUniforms.uDrawdown;

    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uStorm;
      uniform float uDrawdown;
      varying float vWaveCrest;
      varying vec3 vWorldPos;
      ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float amp = mix(0.055, 0.22, uStorm);
        float w1 = sin(transformed.x * 0.28 + uTime * 1.45) * cos(transformed.z * 0.22 + uTime * 1.15);
        float w2 = sin((transformed.x + transformed.z) * 0.55 - uTime * 2.1) * 0.5;
        float wave = (w1 + w2) * amp;
        transformed.y += wave;
        vWaveCrest = wave;
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );

    shader.fragmentShader =
      `
      uniform float uStorm;
      uniform float uDrawdown;
      varying float vWaveCrest;
      varying vec3 vWorldPos;
      ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        // Subtle foam shimmer on wind crests & near active spillway intake (z near 0)
        float crestFoam = smoothstep(0.06, 0.22, vWaveCrest) * mix(0.15, 0.45, uStorm);
        float intakeMix = smoothstep(-8.0, 0.0, vWorldPos.z) * uDrawdown * 0.22;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.94, 0.99), clamp(crestFoam + intakeMix, 0.0, 0.55));
        `
      );
  };
  disposables.push(resMat);

  const reservoirMesh = new THREE.Mesh(resGeo, resMat);
  reservoirMesh.position.set(0, 12.0, -64.0);
  reservoirMesh.receiveShadow = true;
  group.add(reservoirMesh);

  // ---------------------------------------------------------------------------
  // 2. Downstream River & Floodplain Water (Scrolling Flow + Plunge Turbulence)
  // ---------------------------------------------------------------------------
  const riverGeo = new THREE.PlaneGeometry(176, 124, 72, 72);
  riverGeo.rotateX(-Math.PI / 2);
  disposables.push(riverGeo);

  const riverUniforms = {
    uTime: { value: 0 },
    uFlow: { value: 0.2 },
    uStorm: { value: 0 },
  };

  const riverMat = new THREE.MeshStandardMaterial({
    color: '#14698c',
    roughness: 0.14,
    metalness: 0.18,
    envMapIntensity: 1.3,
    transparent: true,
    opacity: 0.88,
  });

  riverMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = riverUniforms.uTime;
    shader.uniforms.uFlow = riverUniforms.uFlow;
    shader.uniforms.uStorm = riverUniforms.uStorm;

    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uFlow;
      varying float vTurb;
      varying vec3 vRiverWorld;
      ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float speed = 2.2 + uFlow * 5.0;
        float plungeDist = max(0.0, 1.0 - abs(transformed.z + 44.0) / 16.0);
        float ripple = sin(transformed.z * 0.65 - uTime * speed) * cos(transformed.x * 0.45 + uTime * 1.8);
        float amp = 0.05 + uFlow * 0.14 + plungeDist * uFlow * 0.28;
        transformed.y += ripple * amp;
        vTurb = clamp(plungeDist * (0.25 + uFlow * 0.95) + abs(ripple) * uFlow * 0.35, 0.0, 1.0);
        vRiverWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );

    shader.fragmentShader =
      `
      uniform float uFlow;
      varying float vTurb;
      varying vec3 vRiverWorld;
      ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        // Aerated whitewater foam in plunge pool & along fast flow streaks
        float centerStreak = exp(-pow(vRiverWorld.x * 0.07, 2.0)) * uFlow * 0.4;
        float foam = clamp(vTurb * 0.85 + centerStreak, 0.0, 0.9);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.97, 1.0), foam * 0.72);
        `
      );
  };
  disposables.push(riverMat);

  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.position.set(0, DAM_CONSTANTS.RIVER_BASE_Y, 72.0);
  riverMesh.receiveShadow = true;
  group.add(riverMesh);

  // ---------------------------------------------------------------------------
  // 3. Overtopping Crest Cascade Sheet (visible when reservoir > 100% crest)
  // ---------------------------------------------------------------------------
  const overtopGeo = new THREE.PlaneGeometry(115, 16.5, 28, 12);
  overtopGeo.rotateX(-Math.PI * 0.34);
  disposables.push(overtopGeo);

  const overtopMat = new THREE.MeshStandardMaterial({
    color: '#d9f4ff',
    roughness: 0.25,
    metalness: 0.05,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
  });
  disposables.push(overtopMat);

  const overtopMesh = new THREE.Mesh(overtopGeo, overtopMat);
  overtopMesh.position.set(0, 8.6, 6.5);
  overtopMesh.visible = false;
  group.add(overtopMesh);

  const update = (
    elapsed: number,
    reservoirY: number,
    downstreamY: number,
    stormIntensity: number,
    dischargeNorm: number,
    maxSafeY: number
  ) => {
    reservoirMesh.position.y = reservoirY;
    riverMesh.position.y = downstreamY;

    resUniforms.uTime.value = elapsed;
    resUniforms.uStorm.value = stormIntensity;
    resUniforms.uDrawdown.value = dischargeNorm;

    riverUniforms.uTime.value = elapsed;
    riverUniforms.uFlow.value = dischargeNorm;
    riverUniforms.uStorm.value = stormIntensity;

    // Slight muddy-brown tint to river water during heavy flood/storm runoff
    const turbidity = THREE.MathUtils.clamp(dischargeNorm * 0.5 + stormIntensity * 0.35, 0, 0.75);
    riverMat.color.setRGB(
      THREE.MathUtils.lerp(0.08, 0.22, turbidity),
      THREE.MathUtils.lerp(0.41, 0.44, turbidity),
      THREE.MathUtils.lerp(0.55, 0.43, turbidity)
    );

    // Overtopping cascade when reservoir breaches max crest
    const overtopDepth = reservoirY - (maxSafeY + 0.15);
    if (overtopDepth > 0) {
      overtopMesh.visible = true;
      overtopMat.opacity = THREE.MathUtils.clamp(overtopDepth * 1.4, 0.15, 0.88);
    } else {
      overtopMesh.visible = false;
    }
  };

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

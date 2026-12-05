import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { createTerrainAndFoliage, TerrainRig } from './terrain';
import { createHydroelectricDam, DamRig } from './dam';
import { createDownstreamVillage, VillageRig } from './village';
import { createWaterSystem, WaterRig } from './water';
import { createParticleSystems, ParticleRig } from './particles';
import { DamAudioEngine } from './audio';
import {
  AlertState,
  CAMERA_PRESETS,
  CameraPreset,
  DAM_CONSTANTS,
  DAM_PROFILES,
  DamId,
  DamProfile,
  GateKind,
  SimulationState,
  WeatherMode,
} from './types';

const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _skySunny = new THREE.Color('#9ecbe6');
const _skyStorm = new THREE.Color('#273545');
const _skyLerp = new THREE.Color();
const _sunSunny = new THREE.Color('#fff2d6');
const _sunStorm = new THREE.Color('#9bb0c4');

function detectSoftwareWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class DamEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;

  private textures: ProceduralTextureSet;
  private terrain: TerrainRig;
  private dam: DamRig;
  private village: VillageRig;
  private water: WaterRig;
  private particles: ParticleRig;
  private audio = new DamAudioEngine();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private envTexture: THREE.Texture;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private uiSyncAccum = 0;
  private weatherWavePhase = 0;
  private cameraTransitionActive = false;

  private profile: DamProfile;
  private state: SimulationState;
  private inflowOverride: number | null = null;
  private onStateUpdate: (state: SimulationState) => void;
  private onWebGLContextLost?: () => void;

  constructor(
    container: HTMLElement,
    onStateUpdate: (state: SimulationState) => void,
    onWebGLContextLost?: () => void,
    initialDamId: DamId = 'song_ba_ha'
  ) {
    this.container = container;
    this.onStateUpdate = onStateUpdate;
    this.onWebGLContextLost = onWebGLContextLost;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.profile = DAM_PROFILES[initialDamId];
    this.state = this.createInitialState(this.profile);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = _skySunny.clone();
    this.scene.fog = new THREE.FogExp2('#9ecbe6', 0.0042);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 450);
    const initCam = CAMERA_PRESETS.overview;
    this.camera.position.set(...initCam.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...initCam.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 14;
    this.controls.maxDistance = 165;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });
    this.controls.update();

    this.hemiLight = new THREE.HemisphereLight('#bfe4ff', '#3a4a36', 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff2d6', 2.05);
    this.sunLight.position.set(52, 70, 42);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 210;
    const d = 82;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight('#93c5fd', 0.55);
    this.rimLight.position.set(-48, 30, -54);
    this.scene.add(this.rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.terrain = createTerrainAndFoliage(this.profile);
    this.scene.add(this.terrain.group);

    this.dam = createHydroelectricDam(this.textures, this.profile);
    this.scene.add(this.dam.group);

    this.village = createDownstreamVillage(this.profile);
    this.scene.add(this.village.group);

    this.water = createWaterSystem();
    this.scene.add(this.water.group);

    this.particles = createParticleSystems(this.textures.particleSprite);
    this.scene.add(this.particles.group);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.onStateUpdate({ ...this.state });
    this.tick();
  }

  private createInitialState(profile: DamProfile): SimulationState {
    const firstScenario = profile.scenarios[0];
    const startPercent = firstScenario.reservoirPercent ?? 74;
    const reservoirY = this.percentToY(startPercent, profile);
    const gateTargets = profile.gates.map((spec, idx) =>
      firstScenario.gatePattern(idx, spec)
    );

    return {
      damId: profile.id,
      reservoirPercent: startPercent,
      reservoirY,
      downstreamY: DAM_CONSTANTS.RIVER_BASE_Y,
      gateTargets,
      gateActuals: [...gateTargets],
      gateFlows: new Array(profile.gateCount).fill(0),
      turbineLoad: firstScenario.turbineLoad,
      turbineFlow: Math.round(profile.maxTurbineFlow * (firstScenario.turbineLoad / 100)),
      totalOutflow: 0,
      inflow: profile.sunnyInflow,
      powerMW: Math.round(profile.maxPowerMW * (firstScenario.turbineLoad / 100)),
      totalMWh: 0,
      floodDepth: 0,
      weather: firstScenario.weather,
      rainIntensity: firstScenario.weather === 'storm' ? 1 : 0,
      simSpeed: 1,
      alertState: 'normal',
      damStress: 0,
      score: 100,
    };
  }

  private percentToY(pct: number, profile: DamProfile): number {
    return (
      profile.reservoirMinY +
      (pct / 100) * (profile.reservoirMaxSafeY - profile.reservoirMinY)
    );
  }

  public switchDam(damId: DamId): void {
    const nextProfile = DAM_PROFILES[damId];
    if (!nextProfile) return;
    this.profile = nextProfile;
    this.inflowOverride = null;

    // Rebuild terrain, dam, and village geometry tailored to the selected dam
    this.scene.remove(this.terrain.group);
    this.terrain.dispose();
    this.terrain = createTerrainAndFoliage(nextProfile);
    this.scene.add(this.terrain.group);

    this.scene.remove(this.dam.group);
    this.dam.dispose();
    this.dam = createHydroelectricDam(this.textures, nextProfile);
    this.scene.add(this.dam.group);

    this.scene.remove(this.village.group);
    this.village.dispose();
    this.village = createDownstreamVillage(nextProfile);
    this.scene.add(this.village.group);

    this.particles.reset();
    this.state = this.createInitialState(nextProfile);

    // Frame wider for Three Gorges Dam
    if (damId === 'tam_hiep') {
      _camGoalPos.set(74, 42, 80);
      _camGoalTarget.set(0, 8, 12);
      this.cameraTransitionActive = true;
    } else {
      this.selectCameraPreset('overview');
    }

    this.onStateUpdate({ ...this.state });
  }

  public applyScenario(scenarioId: string): void {
    const scenario = this.profile.scenarios.find((s) => s.id === scenarioId);
    if (!scenario) return;

    this.state.weather = scenario.weather;
    this.state.turbineLoad = scenario.turbineLoad;
    if (scenario.reservoirPercent !== undefined) {
      this.state.reservoirPercent = scenario.reservoirPercent;
      this.state.reservoirY = this.percentToY(scenario.reservoirPercent, this.profile);
    }
    this.state.gateTargets = this.profile.gates.map((spec, i) =>
      scenario.gatePattern(i, spec)
    );
    this.state.alertState = 'normal';
    this.state.damStress = 0;

    // Special historical 75,000 m³/s peak inflow for Tam Hiệp 2020 flood scenario
    this.inflowOverride = scenarioId === 'th_peak75k' ? 75000 : null;
  }

  public setGateTarget(index: number, value: number): void {
    if (index < 0 || index >= this.profile.gateCount) return;
    this.state.gateTargets[index] = THREE.MathUtils.clamp(value, 0, 100);
  }

  public setAllGates(value: number): void {
    const v = THREE.MathUtils.clamp(value, 0, 100);
    this.state.gateTargets = new Array(this.profile.gateCount).fill(v);
  }

  public setGateGroupTarget(kind: GateKind, value: number): void {
    const v = THREE.MathUtils.clamp(value, 0, 100);
    for (let i = 0; i < this.profile.gates.length; i++) {
      if (this.profile.gates[i].kind === kind) {
        this.state.gateTargets[i] = v;
      }
    }
  }

  public setCenterGates(value: number): void {
    const v = THREE.MathUtils.clamp(value, 0, 100);
    const total = this.profile.gateCount;
    const start = Math.floor(total / 2) - 2;
    const end = start + 3;
    this.state.gateTargets = this.state.gateTargets.map((_, i) =>
      i >= start && i <= end ? v : 0
    );
  }

  public setTurbineLoad(value: number): void {
    this.state.turbineLoad = THREE.MathUtils.clamp(value, 0, 100);
  }

  public setWeather(weather: WeatherMode): void {
    this.state.weather = weather;
    if (weather === 'sunny') {
      this.inflowOverride = null;
    }
  }

  public setSimSpeed(speed: 1 | 2): void {
    this.state.simSpeed = speed;
  }

  public setAudioEnabled(enabled: boolean): void {
    this.audio.setEnabled(enabled);
  }

  public selectCameraPreset(preset: CameraPreset): void {
    const p = CAMERA_PRESETS[preset];
    const scale = this.profile.id === 'tam_hiep' ? 1.28 : this.profile.id === 'hoa_binh' ? 1.08 : 1.0;
    _camGoalPos.set(p.pos[0] * scale, p.pos[1] * (scale > 1.1 ? 1.15 : 1), p.pos[2] * scale);
    _camGoalTarget.set(...p.target);
    this.cameraTransitionActive = true;
  }

  public resetSimulation(): void {
    this.inflowOverride = null;
    this.state = this.createInitialState(this.profile);
    this.particles.reset();
    this.selectCameraPreset('overview');
    this.onStateUpdate({ ...this.state });
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.onWebGLContextLost?.();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
  };

  private stepPhysics(dt: number, elapsed: number): void {
    const simDt = dt * this.state.simSpeed;
    const p = this.profile;

    // 1. Weather & Natural Inflow Surge
    const targetRain = this.state.weather === 'storm' ? 1.0 : 0.0;
    this.state.rainIntensity = THREE.MathUtils.damp(
      this.state.rainIntensity,
      targetRain,
      1.8,
      dt
    );

    this.weatherWavePhase += simDt * 0.45;
    const gust =
      (Math.sin(this.weatherWavePhase) * 0.65 +
        Math.sin(this.weatherWavePhase * 2.3) * 0.35) *
      p.inflowGustAmp;

    const baseInflow =
      this.inflowOverride !== null
        ? this.inflowOverride + gust * 0.6
        : this.state.weather === 'storm'
          ? p.stormInflow + gust * 1.4
          : p.sunnyInflow + gust * 0.4;
    this.state.inflow = Math.max(50, Math.round(baseInflow));

    // 2. Smooth Gate Actuator Kinematics
    for (let i = 0; i < p.gateCount; i++) {
      this.state.gateActuals[i] = THREE.MathUtils.damp(
        this.state.gateActuals[i],
        this.state.gateTargets[i],
        4.2,
        simDt
      );
    }

    // 3. Hydraulic Discharge Calculations across all gates
    const resY = this.percentToY(this.state.reservoirPercent, p);
    this.state.reservoirY = resY;

    let totalSpillFlow = 0;
    for (let i = 0; i < p.gateCount; i++) {
      const spec = p.gates[i];
      const openFrac = (this.state.gateActuals[i] ?? 0) / 100;
      const head = Math.max(0, resY - spec.sillY);
      const q = head > 0.05 ? spec.flowCoeff * openFrac * Math.sqrt(head) : 0;
      this.state.gateFlows[i] = Math.round(q);
      totalSpillFlow += q;
    }

    // Turbine flow & Power Output (MW)
    const headFrac = THREE.MathUtils.clamp((this.state.reservoirPercent - 12) / 88, 0, 1.08);
    const turbFrac = this.state.turbineLoad / 100;
    const turbFlow =
      this.state.reservoirPercent > 12
        ? turbFrac * p.maxTurbineFlow * (0.45 + 0.55 * headFrac)
        : 0;
    this.state.turbineFlow = Math.round(turbFlow);

    const mw =
      this.state.reservoirPercent > 12
        ? turbFrac * p.maxPowerMW * Math.pow(headFrac, 0.85)
        : 0;
    this.state.powerMW = Math.round(mw);

    if (this.state.alertState !== 'breached') {
      this.state.totalMWh += (mw * simDt) / 60;
    }

    const overtopFlow =
      this.state.reservoirPercent > 100
        ? (this.state.reservoirPercent - 100) * (p.safeDownstreamFlow * 0.25)
        : 0;

    this.state.totalOutflow = Math.round(totalSpillFlow + turbFlow + overtopFlow);

    // 4. Reservoir Water Balance Integration
    if (this.state.alertState !== 'breached') {
      const netFlow = this.state.inflow - this.state.totalOutflow;
      this.state.reservoirPercent = THREE.MathUtils.clamp(
        this.state.reservoirPercent + netFlow * p.reservoirAreaFactor * simDt,
        4,
        110
      );
      this.state.reservoirY = this.percentToY(this.state.reservoirPercent, p);
    } else {
      this.state.reservoirPercent = Math.max(15, this.state.reservoirPercent - 4.2 * simDt);
      this.state.reservoirY = this.percentToY(this.state.reservoirPercent, p);
      this.state.totalOutflow = Math.round(p.safeDownstreamFlow * 2.2);
    }

    // 5. Downstream River Height & Village Flood Calculation
    const excessFlow = Math.max(0, this.state.totalOutflow - p.safeDownstreamFlow);
    const targetDownstreamY =
      DAM_CONSTANTS.RIVER_BASE_Y +
      Math.min(1.35, (this.state.totalOutflow / p.safeDownstreamFlow) * 1.15) +
      Math.min(2.6, Math.pow(excessFlow / (p.safeDownstreamFlow * 0.65), 0.85) * 1.6);

    this.state.downstreamY = THREE.MathUtils.damp(
      this.state.downstreamY,
      targetDownstreamY,
      1.6,
      simDt
    );

    const floodDepth = Math.max(0, this.state.downstreamY - DAM_CONSTANTS.VILLAGE_BANK_Y);
    this.state.floodDepth = Number(floodDepth.toFixed(2));

    // 6. Structural Stress & Alert Classification
    if (this.state.alertState !== 'breached') {
      if (this.state.reservoirPercent >= 100) {
        this.state.damStress = Math.min(
          100,
          this.state.damStress + (this.state.reservoirPercent - 99.5) * 3.8 * simDt
        );
      } else {
        this.state.damStress = Math.max(0, this.state.damStress - 6.5 * simDt);
      }

      let nextAlert: AlertState = 'normal';
      if (this.state.damStress >= 100 || this.state.reservoirPercent >= 108.5) {
        nextAlert = 'breached';
      } else if (this.state.reservoirPercent >= 96) {
        nextAlert = 'overtop_danger';
      } else if (floodDepth > 0.08) {
        nextAlert = 'flood_warning';
      }
      this.state.alertState = nextAlert;

      if (nextAlert === 'normal' && mw > p.maxPowerMW * 0.25) {
        this.state.score = Math.min(100, this.state.score + 1.2 * simDt);
      } else if (nextAlert === 'flood_warning') {
        this.state.score = Math.max(0, this.state.score - 3.5 * simDt);
      } else if (nextAlert === 'overtop_danger') {
        this.state.score = Math.max(0, this.state.score - 5.0 * simDt);
      }
    }

    // 7. Atmosphere & Lighting Mood
    const rain = this.state.rainIntensity;
    _skyLerp.copy(_skySunny).lerp(_skyStorm, rain);
    if (rain > 0.7 && Math.sin(elapsed * 7.3) * Math.cos(elapsed * 19.1) > 0.96) {
      _skyLerp.offsetHSL(0, 0, 0.22);
      this.sunLight.intensity = 3.1;
    } else {
      this.sunLight.intensity = THREE.MathUtils.lerp(2.05, 0.92, rain);
    }

    (this.scene.background as THREE.Color).copy(_skyLerp);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_skyLerp);
      this.scene.fog.density = THREE.MathUtils.lerp(0.004, 0.0088, rain);
    }
    this.sunLight.color.copy(_sunSunny).lerp(_sunStorm, rain);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.72, 0.48, rain);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    if (this.cameraTransitionActive) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoalPos.x, 5.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoalPos.y, 5.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoalPos.z, 5.5, dt);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camGoalTarget.x, 5.5, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camGoalTarget.y, 5.5, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camGoalTarget.z, 5.5, dt);

      if (this.camera.position.distanceTo(_camGoalPos) < 0.25) {
        this.cameraTransitionActive = false;
      }
    }

    this.controls.update();
    this.stepPhysics(dt, elapsed);

    const alertNum =
      this.state.alertState === 'overtop_danger' || this.state.alertState === 'breached'
        ? 2
        : this.state.alertState === 'flood_warning'
          ? 1
          : 0;
    const dischargeNorm = THREE.MathUtils.clamp(
      this.state.totalOutflow / this.profile.safeDownstreamFlow,
      0,
      1.35
    );

    this.dam.updateGates(this.state.gateActuals, alertNum, this.state.powerMW);
    this.village.updateFloodStatus(this.state.floodDepth);
    this.water.update(
      elapsed,
      this.state.reservoirY,
      this.state.downstreamY,
      this.state.rainIntensity,
      dischargeNorm,
      this.profile.reservoirMaxSafeY
    );
    this.particles.update(
      dt * this.state.simSpeed,
      this.profile,
      this.state.reservoirY,
      this.state.downstreamY,
      this.state.gateActuals,
      this.state.turbineLoad,
      this.state.rainIntensity
    );

    this.audio.update(
      dt,
      THREE.MathUtils.clamp(
        this.state.totalOutflow / (this.profile.safeDownstreamFlow * 1.1),
        0,
        1
      ),
      this.state.powerMW / this.profile.maxPowerMW,
      this.state.rainIntensity,
      alertNum >= 2 || this.state.floodDepth > 0.1
    );

    this.uiSyncAccum += dt;
    if (this.uiSyncAccum >= 0.065) {
      this.uiSyncAccum = 0;
      this.onStateUpdate({
        ...this.state,
        gateTargets: [...this.state.gateTargets],
        gateActuals: [...this.state.gateActuals],
        gateFlows: [...this.state.gateFlows],
      });
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.controls.dispose();
    this.audio.dispose();
    this.terrain.dispose();
    this.dam.dispose();
    this.village.dispose();
    this.water.dispose();
    this.particles.dispose();
    this.textures.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { DamEngine } from './sim/DamEngine';
import { DamHUD } from './components/DamHUD';
import { downloadStandaloneHtml } from './sim/exportSingleHtml';
import {
  CameraPreset,
  DAM_CONSTANTS,
  DAM_PROFILES,
  DamId,
  GateKind,
  SimulationState,
  WeatherMode,
} from './sim/types';

const INITIAL_PROFILE = DAM_PROFILES.song_ba_ha;
const INITIAL_SCENARIO = INITIAL_PROFILE.scenarios[0];
const INITIAL_GATES = INITIAL_PROFILE.gates.map((spec, idx) =>
  INITIAL_SCENARIO.gatePattern(idx, spec)
);

const INITIAL_HUD_STATE: SimulationState = {
  damId: INITIAL_PROFILE.id,
  reservoirPercent: INITIAL_SCENARIO.reservoirPercent ?? 74,
  reservoirY: 12.3,
  downstreamY: DAM_CONSTANTS.RIVER_BASE_Y,
  gateTargets: [...INITIAL_GATES],
  gateActuals: [...INITIAL_GATES],
  gateFlows: new Array(INITIAL_PROFILE.gateCount).fill(0),
  turbineLoad: INITIAL_SCENARIO.turbineLoad,
  turbineFlow: Math.round(
    INITIAL_PROFILE.maxTurbineFlow * (INITIAL_SCENARIO.turbineLoad / 100)
  ),
  totalOutflow: 1150,
  inflow: INITIAL_PROFILE.sunnyInflow,
  powerMW: Math.round(
    INITIAL_PROFILE.maxPowerMW * (INITIAL_SCENARIO.turbineLoad / 100)
  ),
  totalMWh: 0,
  floodDepth: 0,
  weather: INITIAL_SCENARIO.weather,
  rainIntensity: 0,
  simSpeed: 1,
  alertState: 'normal',
  damStress: 0,
  score: 100,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DamEngine | null>(null);

  const [simState, setSimState] = useState<SimulationState>(INITIAL_HUD_STATE);
  const [activePreset, setActivePreset] = useState<CameraPreset>('overview');
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new DamEngine(
      container,
      (nextState) => {
        setSimState(nextState);
      },
      () => {
        setContextLost(true);
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSwitchDam = useCallback((damId: DamId) => {
    setActivePreset('overview');
    engineRef.current?.switchDam(damId);
  }, []);

  const handleApplyScenario = useCallback((scenarioId: string) => {
    engineRef.current?.applyScenario(scenarioId);
  }, []);

  const handleGateChange = useCallback((index: number, value: number) => {
    engineRef.current?.setGateTarget(index, value);
    setSimState((prev) => {
      const nextTargets = [...prev.gateTargets];
      nextTargets[index] = value;
      return { ...prev, gateTargets: nextTargets };
    });
  }, []);

  const handleSetAllGates = useCallback((value: number) => {
    engineRef.current?.setAllGates(value);
    setSimState((prev) => ({
      ...prev,
      gateTargets: new Array(prev.gateTargets.length).fill(value),
    }));
  }, []);

  const handleSetGateGroup = useCallback((kind: GateKind, value: number) => {
    engineRef.current?.setGateGroupTarget(kind, value);
    setSimState((prev) => {
      const profile = DAM_PROFILES[prev.damId];
      const nextTargets = prev.gateTargets.map((old, idx) =>
        profile.gates[idx]?.kind === kind ? value : old
      );
      return { ...prev, gateTargets: nextTargets };
    });
  }, []);

  const handleSetCenterGates = useCallback((value: number) => {
    engineRef.current?.setCenterGates(value);
    setSimState((prev) => {
      const total = prev.gateTargets.length;
      const start = Math.floor(total / 2) - 2;
      const end = start + 3;
      return {
        ...prev,
        gateTargets: prev.gateTargets.map((_, i) => (i >= start && i <= end ? value : 0)),
      };
    });
  }, []);

  const handleTurbineChange = useCallback((value: number) => {
    engineRef.current?.setTurbineLoad(value);
    setSimState((prev) => ({ ...prev, turbineLoad: value }));
  }, []);

  const handleWeatherChange = useCallback((weather: WeatherMode) => {
    engineRef.current?.setWeather(weather);
    setSimState((prev) => ({ ...prev, weather }));
  }, []);

  const handleSpeedChange = useCallback((speed: 1 | 2) => {
    engineRef.current?.setSimSpeed(speed);
    setSimState((prev) => ({ ...prev, simSpeed: speed }));
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    setActivePreset(preset);
    engineRef.current?.selectCameraPreset(preset);
  }, []);

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      engineRef.current?.setAudioEnabled(next);
      return next;
    });
  }, []);

  const handleReset = useCallback(() => {
    setActivePreset('overview');
    engineRef.current?.resetSimulation();
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#081018]">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={mountRef}
        className="h-full w-full"
        aria-label="Không gian mô phỏng 3D WebGL đập thủy điện"
      />

      {contextLost ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#081018]/95 p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6">
            <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">
              Kết nối WebGL bị gián đoạn
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Trình duyệt đã tạm ngưng ngữ cảnh đồ họa 3D. Vui lòng tải lại trang để tiếp tục mô phỏng.
            </p>
          </div>
        </div>
      ) : (
        <DamHUD
          state={simState}
          activePreset={activePreset}
          audioEnabled={audioEnabled}
          onSwitchDam={handleSwitchDam}
          onApplyScenario={handleApplyScenario}
          onGateChange={handleGateChange}
          onSetAllGates={handleSetAllGates}
          onSetGateGroup={handleSetGateGroup}
          onSetCenterGates={handleSetCenterGates}
          onTurbineChange={handleTurbineChange}
          onWeatherChange={handleWeatherChange}
          onSpeedChange={handleSpeedChange}
          onCameraPreset={handleCameraPreset}
          onToggleAudio={handleToggleAudio}
          onExportHtml={downloadStandaloneHtml}
          onReset={handleReset}
        />
      )}
    </main>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Download,
  Info,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
  Waves,
  Zap,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  CameraPreset,
  DAM_PROFILES,
  DamId,
  GateKind,
  SimulationState,
  WeatherMode,
} from '../sim/types';

interface DamHUDProps {
  state: SimulationState;
  activePreset: CameraPreset;
  audioEnabled: boolean;
  onSwitchDam: (damId: DamId) => void;
  onApplyScenario: (scenarioId: string) => void;
  onGateChange: (index: number, value: number) => void;
  onSetAllGates: (value: number) => void;
  onSetGateGroup: (kind: GateKind, value: number) => void;
  onSetCenterGates: (value: number) => void;
  onTurbineChange: (value: number) => void;
  onWeatherChange: (weather: WeatherMode) => void;
  onSpeedChange: (speed: 1 | 2) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onToggleAudio: () => void;
  onExportHtml: () => void;
  onReset: () => void;
}

const DAM_ORDER: DamId[] = ['song_ba_ha', 'hoa_binh', 'tam_hiep'];

const GATE_GROUP_META: { kind: GateKind; title: string; accent: string }[] = [
  { kind: 'surface', title: '22 Cửa xả lũ mặt', accent: 'text-sky-300' },
  { kind: 'deep', title: '23 Cửa xả lũ sâu', accent: 'text-cyan-300' },
  { kind: 'silt', title: '32 Cửa xả cát / thi công', accent: 'text-amber-300' },
];

const fmtNum = (n: number): string => Math.round(n).toLocaleString('vi-VN');

export const DamHUD: React.FC<DamHUDProps> = ({
  state,
  activePreset,
  audioEnabled,
  onSwitchDam,
  onApplyScenario,
  onGateChange,
  onSetAllGates,
  onSetGateGroup,
  onSetCenterGates,
  onTurbineChange,
  onWeatherChange,
  onSpeedChange,
  onCameraPreset,
  onToggleAudio,
  onExportHtml,
  onReset,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showDetailed77, setShowDetailed77] = useState(false);
  const [active77Tab, setActive77Tab] = useState<GateKind>('deep');

  const profile = DAM_PROFILES[state.damId];

  // Reset detailed 77-gate drawer when switching away from Tam Hiệp
  useEffect(() => {
    if (profile.gateCount <= 12) {
      setShowDetailed77(false);
    }
  }, [profile.gateCount]);

  // Keyboard shortcut 'H' to toggle HUD dock for unobstructed Cinema View
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && !(e.target instanceof HTMLInputElement)) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const groupStats = useMemo(() => {
    const stats: Record<GateKind, { count: number; avgPct: number; flow: number }> = {
      surface: { count: 0, avgPct: 0, flow: 0 },
      deep: { count: 0, avgPct: 0, flow: 0 },
      silt: { count: 0, avgPct: 0, flow: 0 },
    };
    profile.gates.forEach((spec, idx) => {
      const bucket = stats[spec.kind];
      bucket.count += 1;
      bucket.avgPct += state.gateTargets[idx] ?? 0;
      bucket.flow += state.gateFlows[idx] ?? 0;
    });
    (['surface', 'deep', 'silt'] as GateKind[]).forEach((k) => {
      if (stats[k].count > 0) {
        stats[k].avgPct = Math.round(stats[k].avgPct / stats[k].count);
      }
    });
    return stats;
  }, [profile.gates, state.gateTargets, state.gateFlows]);

  const isDanger = state.alertState === 'overtop_danger' || state.alertState === 'breached';
  const isFlood = state.alertState === 'flood_warning';

  const statusConfig = {
    normal: {
      label: 'Vận hành an toàn',
      className: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/70',
      Icon: ShieldCheck,
    },
    flood_warning: {
      label: `Ngập hạ lưu (+${state.floodDepth.toFixed(1)}m)`,
      className: 'text-amber-300 border-amber-500/50 bg-amber-950/75',
      Icon: Waves,
    },
    overtop_danger: {
      label: 'Nguy cơ tràn & vỡ đập',
      className: 'text-rose-300 border-rose-500/60 bg-rose-950/80',
      Icon: AlertTriangle,
    },
    breached: {
      label: 'Đập đã bị vỡ!',
      className: 'text-rose-200 border-rose-400 bg-rose-900/90',
      Icon: AlertTriangle,
    },
  }[state.alertState];

  const StatusIcon = statusConfig.Icon;
  const reservoirPctClamped = Math.min(100, Math.max(0, state.reservoirPercent));
  const floodRiskPct = Math.min(
    100,
    Math.round((state.totalOutflow / profile.safeDownstreamFlow) * 100)
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* TOP BAR: Dam Selector & Telemetry (Left) + Camera & Actions (Right) */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        {/* Top-Left Compact Telemetry Card (no backdrop-blur over WebGL) */}
        <div className="pointer-events-auto flex flex-col gap-2 rounded-xl border border-slate-700/70 bg-[#09121d]/92 px-3.5 py-2.5 shadow-lg">
          {/* Dam Switcher Tabs + Active Dam Title */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/90 p-0.5">
              {DAM_ORDER.map((id) => {
                const p = DAM_PROFILES[id];
                const active = state.damId === id;
                const shortName =
                  id === 'song_ba_ha'
                    ? 'Sông Ba Hạ'
                    : id === 'hoa_binh'
                      ? 'Hòa Bình'
                      : 'Tam Hiệp';
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSwitchDam(id)}
                    title={p.summary}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {shortName} · {p.gateCount} cửa
                  </button>
                );
              })}
            </div>

            <div
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${statusConfig.className}`}
            >
              <StatusIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{statusConfig.label}</span>
            </div>
          </div>

          {/* Dam Info + Live Hydrology Telemetry */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <div className="flex flex-col">
              <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap">
                {profile.name}
              </h1>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                <span>{profile.location}</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-300">{profile.gateBreakdownText}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Dòng vào: <strong className="font-mono-num text-sky-300">{fmtNum(state.inflow)} m³/s</strong>
                </span>
              </div>
            </div>

            <div className="h-7 w-px bg-slate-700/70 hidden sm:block" />

            <div className="flex items-center gap-3.5 text-xs">
              <div>
                <div className="text-[11px] text-slate-400">Mực nước hồ</div>
                <div
                  className={`font-mono-num text-sm font-semibold ${
                    state.reservoirPercent >= 96
                      ? 'text-rose-400'
                      : state.reservoirPercent >= 88
                        ? 'text-amber-300'
                        : 'text-sky-300'
                  }`}
                >
                  {state.reservoirPercent.toFixed(1)}%
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-400">Lưu lượng xả</div>
                <div
                  className={`font-mono-num text-sm font-semibold ${
                    state.totalOutflow > profile.safeDownstreamFlow
                      ? 'text-amber-300'
                      : 'text-cyan-300'
                  }`}
                >
                  {fmtNum(state.totalOutflow)} m³/s
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-400">Công suất</div>
                <div className="font-mono-num text-sm font-semibold text-emerald-300">
                  {fmtNum(state.powerMW)} MW
                </div>
              </div>

              <div className="hidden md:block">
                <div className="text-[11px] text-slate-400">An toàn</div>
                <div className="font-mono-num text-sm font-semibold text-slate-100">
                  {Math.round(state.score)}/100
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right Camera Presets & Utility Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-700/70 bg-[#09121d]/92 p-1.5 shadow-lg">
          <div className="flex items-center gap-1">
            {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((presetKey) => {
              const active = activePreset === presetKey;
              return (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => onCameraPreset(presetKey)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {CAMERA_PRESETS[presetKey].label}
                </button>
              );
            })}
          </div>

          <div className="h-5 w-px bg-slate-700/70" />

          <button
            type="button"
            onClick={onToggleAudio}
            title={audioEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              audioEnabled
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{audioEnabled ? 'Âm thanh' : 'Tắt tiếng'}</span>
          </button>

          <button
            type="button"
            onClick={onExportHtml}
            title="Tải xuống phiên bản 1 file HTML dùng Three.js CDN"
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Xuất HTML</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            title="Khởi động lại"
            className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Đặt lại</span>
          </button>
        </div>
      </div>

      {/* DAM BREACH MODAL OVERLAY */}
      {state.alertState === 'breached' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="max-w-md rounded-2xl border border-rose-500/60 bg-[#0d1622] p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h2 className="font-display text-xl font-bold text-white">
              Sự cố tràn & vỡ {profile.name}!
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Mực nước hồ chứa vượt ngưỡng an toàn 100% quá lâu gây quá tải kết cấu đập. Tổng sản lượng điện đã phát:{' '}
              <strong className="font-mono-num text-emerald-300">{state.totalMWh.toFixed(1)} MWh</strong>.
            </p>
            <button
              type="button"
              onClick={onReset}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Khởi động lại mô phỏng
            </button>
          </div>
        </div>
      )}

      {/* COLLAPSIBLE BOTTOM CONTROL DOCK (Zero Viewport Occlusion) */}
      <div className="flex flex-col items-center">
        <div
          className="pointer-events-auto flex flex-col items-center transition-transform duration-200 ease-out"
          style={{
            transform: dockCollapsed ? 'translateY(calc(100% - 34px))' : 'translateY(0)',
            width: 'min(1080px, 96vw)',
          }}
        >
          {/* Collapse / Expand Handle */}
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="flex items-center gap-1.5 rounded-t-lg border border-b-0 border-slate-700/80 bg-[#09121d]/95 px-4 py-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Hiện bảng điều khiển {profile.gateCount} cửa xả (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Ẩn bảng điều khiển (H)</span>
              </>
            )}
          </button>

          {/* Main Dock Panel */}
          <div className="w-full rounded-2xl rounded-t-none sm:rounded-t-2xl border border-slate-700/80 bg-[#09121d]/94 px-4 py-3 shadow-2xl">
            {/* Row 1: Hydrology Gauges + Turbine Load + Weather & Speed */}
            <div className="mb-2.5 grid grid-cols-1 gap-3 border-b border-slate-800 pb-2.5 md:grid-cols-12 md:items-center">
              {/* Reservoir Gauge */}
              <div className="md:col-span-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">Mực nước hồ</span>
                  <span className="font-mono-num font-semibold text-sky-300">
                    {state.reservoirPercent.toFixed(1)}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all duration-150 ${
                      isDanger
                        ? 'bg-rose-500'
                        : state.reservoirPercent >= 88
                          ? 'bg-amber-400'
                          : 'bg-sky-400'
                    }`}
                    style={{ width: `${reservoirPctClamped}%` }}
                  />
                </div>
              </div>

              {/* Downstream Flood Gauge */}
              <div className="md:col-span-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">Áp lực hạ lưu</span>
                  <span
                    className={`font-mono-num font-semibold ${
                      isFlood ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {fmtNum(state.totalOutflow)}/{fmtNum(profile.safeDownstreamFlow)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all duration-150 ${
                      floodRiskPct > 100
                        ? 'bg-rose-500'
                        : floodRiskPct > 85
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.min(100, floodRiskPct)}%` }}
                  />
                </div>
              </div>

              {/* Turbine Load Control */}
              <div className="md:col-span-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 font-medium text-emerald-300">
                    <Zap className="h-3 w-3" />
                    Tua-bin ({fmtNum(profile.maxPowerMW)} MW)
                  </span>
                  <span className="font-mono-num text-emerald-300">
                    {Math.round(state.turbineLoad)}% · {fmtNum(state.turbineFlow)} m³/s
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(state.turbineLoad)}
                  onChange={(e) => onTurbineChange(Number(e.target.value))}
                  className="dam-slider w-full"
                  aria-label="Tải tua-bin phát điện"
                />
              </div>

              {/* Weather & Speed Controls */}
              <div className="flex items-center justify-end gap-1.5 md:col-span-3">
                <div className="flex items-center rounded-lg border border-slate-700/80 bg-slate-900/80 p-0.5">
                  <button
                    type="button"
                    onClick={() => onWeatherChange('sunny')}
                    className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      state.weather === 'sunny'
                        ? 'bg-amber-400 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Sun className="h-3 w-3" />
                    <span>Nắng</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onWeatherChange('storm')}
                    className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      state.weather === 'storm'
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <CloudRain className="h-3 w-3" />
                    <span>Mưa bão</span>
                  </button>
                </div>

                <div className="flex items-center rounded-lg border border-slate-700/80 bg-slate-900/80 p-0.5">
                  {([1, 2] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onSpeedChange(spd)}
                      className={`rounded-md px-2 py-1 text-xs font-mono-num font-semibold transition-colors cursor-pointer ${
                        state.simSpeed === spd
                          ? 'bg-slate-200 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Row 1.5: Operational Scenarios for Selected Dam */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Info className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                <span>{profile.referenceNote}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {profile.scenarios.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    title={sc.description}
                    onClick={() => onApplyScenario(sc.id)}
                    className="rounded-lg border border-sky-500/40 bg-sky-950/50 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-800/60 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2: Spillway Gate Controls (12 individual sliders OR 77-gate grouped + detailed tabs) */}
            {profile.gateCount <= 12 ? (
              <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4 lg:grid-cols-6">
                {profile.gates.map((spec, idx) => (
                  <div key={spec.index} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={`font-medium ${
                          spec.kind === 'deep' ? 'text-cyan-300' : 'text-slate-200'
                        }`}
                      >
                        {spec.label}
                      </span>
                      <span className="font-mono-num text-sky-300">
                        {Math.round(state.gateTargets[idx] ?? 0)}% · {fmtNum(state.gateFlows[idx] ?? 0)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(state.gateTargets[idx] ?? 0)}
                      onChange={(e) => onGateChange(idx, Number(e.target.value))}
                      className="dam-slider w-full"
                      aria-label={`Độ mở ${spec.label}`}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {/* 3 Master Group Controls for Tam Hiệp's 77 Gates */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {GATE_GROUP_META.map((grp) => {
                    const st = groupStats[grp.kind];
                    return (
                      <div
                        key={grp.kind}
                        className="rounded-lg border border-slate-800 bg-slate-900/65 px-3 py-2"
                      >
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className={`font-semibold ${grp.accent}`}>{grp.title}</span>
                          <span className="font-mono-num text-slate-200">
                            {st.avgPct}% · {fmtNum(st.flow)} m³/s
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={st.avgPct}
                          onChange={(e) => onSetGateGroup(grp.kind, Number(e.target.value))}
                          className="dam-slider w-full"
                          aria-label={grp.title}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Expandable Per-Gate Grid for all 77 gates */}
                {showDetailed77 && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {GATE_GROUP_META.map((grp) => (
                          <button
                            key={grp.kind}
                            type="button"
                            onClick={() => setActive77Tab(grp.kind)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                              active77Tab === grp.kind
                                ? 'bg-sky-500 text-slate-950 font-semibold'
                                : 'bg-slate-900 text-slate-300 hover:text-white'
                            }`}
                          >
                            {grp.title}
                          </button>
                        ))}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        Điều chỉnh từng cửa riêng lẻ
                      </span>
                    </div>

                    <div className="grid max-h-32 grid-cols-3 gap-x-3 gap-y-1.5 overflow-y-auto pr-1 sm:grid-cols-6 lg:grid-cols-8">
                      {profile.gates
                        .filter((g) => g.kind === active77Tab)
                        .map((spec) => (
                          <div key={spec.index} className="flex flex-col gap-0.5">
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="font-medium text-slate-300">{spec.label}</span>
                              <span className="font-mono-num text-sky-300">
                                {Math.round(state.gateTargets[spec.index] ?? 0)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={Math.round(state.gateTargets[spec.index] ?? 0)}
                              onChange={(e) => onGateChange(spec.index, Number(e.target.value))}
                              className="dam-slider w-full"
                              aria-label={`Độ mở ${spec.label}`}
                            />
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Row 3: Quick Batch Gate Controls */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400">
                  Điều khiển nhanh {profile.gateCount} cửa xả (m³/s mỗi cửa)
                </span>
                {profile.gateCount > 12 && (
                  <button
                    type="button"
                    onClick={() => setShowDetailed77((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/90 px-2 py-0.5 text-[11px] font-medium text-sky-300 hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    <span>{showDetailed77 ? 'Thu gọn 77 cửa' : 'Chi tiết từng cửa (77)'}</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSetAllGates(0)}
                  className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Đóng hết (0%)
                </button>
                <button
                  type="button"
                  onClick={() => onSetCenterGates(50)}
                  className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Mở cửa giữa (50%)
                </button>
                <button
                  type="button"
                  onClick={() => onSetAllGates(50)}
                  className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Mở tất cả 50%
                </button>
                <button
                  type="button"
                  onClick={() => onSetAllGates(100)}
                  className="rounded-lg border border-rose-500/40 bg-rose-950/60 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-900/70 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Xả tối đa 100%
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

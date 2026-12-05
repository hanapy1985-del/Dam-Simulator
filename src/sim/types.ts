export type WeatherMode = 'sunny' | 'storm';

export type CameraPreset = 'overview' | 'upstream' | 'spillway' | 'village';

export type AlertState = 'normal' | 'flood_warning' | 'overtop_danger' | 'breached';

export type DamId = 'song_ba_ha' | 'hoa_binh' | 'tam_hiep';

export type GateKind = 'surface' | 'deep' | 'silt';

export interface GateSpec {
  index: number;
  kind: GateKind;
  label: string;
  x: number;
  sillY: number;
  width: number;
  height: number;
  flowCoeff: number;
}

export interface DamPresetScenario {
  id: string;
  label: string;
  description: string;
  weather: WeatherMode;
  reservoirPercent?: number;
  turbineLoad: number;
  /** Returns target opening % (0..100) for each gate index */
  gatePattern: (index: number, spec: GateSpec) => number;
}

export interface DamProfile {
  id: DamId;
  name: string;
  location: string;
  summary: string;
  gateCount: number;
  gateBreakdownText: string;
  referenceNote: string;
  /** Physical dimensions */
  spillwayHalfWidth: number;
  wingTotalHalfWidth: number;
  gorgeClearHalfW: number;
  downstreamRiverHalfW: number;
  powerhouseX: number;
  crestY: number;
  reservoirMinY: number;
  reservoirMaxSafeY: number;
  reservoirBreachY: number;
  /** Hydrology & power specs */
  maxPowerMW: number;
  maxTurbineFlow: number;
  safeDownstreamFlow: number;
  sunnyInflow: number;
  stormInflow: number;
  inflowGustAmp: number;
  reservoirAreaFactor: number;
  /** Visual concrete tint */
  concreteColor: string;
  /** Gate specifications */
  gates: GateSpec[];
  /** Operational scenarios */
  scenarios: DamPresetScenario[];
}

export interface SimulationState {
  damId: DamId;
  reservoirPercent: number;
  reservoirY: number;
  downstreamY: number;
  gateTargets: number[];
  gateActuals: number[];
  gateFlows: number[];
  turbineLoad: number;
  turbineFlow: number;
  totalOutflow: number;
  inflow: number;
  powerMW: number;
  totalMWh: number;
  floodDepth: number;
  weather: WeatherMode;
  rainIntensity: number;
  simSpeed: 1 | 2;
  alertState: AlertState;
  damStress: number;
  score: number;
}

export const DAM_CONSTANTS = {
  BED_UPSTREAM_Y: -4.0,
  BED_DOWNSTREAM_Y: 0.0,
  RIVER_BASE_Y: 1.2,
  VILLAGE_BANK_Y: 2.65,
  CHUTE_START_Z: 0.8,
  CHUTE_END_Z: 15.2,
  CHUTE_END_Y: 0.9,
} as const;

// ---------------------------------------------------------------------------
// 1. Thủy điện Sông Ba Hạ (Đắk Lắk) — 12 cửa xả tràn
// ---------------------------------------------------------------------------
const songBaHaGates: GateSpec[] = Array.from({ length: 12 }, (_, i) => ({
  index: i,
  kind: 'surface',
  label: `Cửa ${i + 1}`,
  x: (i - 5.5) * 3.2,
  sillY: 8.4,
  width: 2.35,
  height: 5.4,
  flowCoeff: 572, // 12 gates @ 100% & 96% level (H=5.51m) => ~16,100 m³/s
}));

// ---------------------------------------------------------------------------
// 2. Thủy điện Hòa Bình (Sông Đà) — 12 cửa (6 cửa xả đáy + 6 cửa xả mặt)
// ---------------------------------------------------------------------------
const hoaBinhGates: GateSpec[] = [
  // 6 Cửa xả đáy (index 0..5) nằm sâu dưới thân đập
  ...Array.from({ length: 6 }, (_, i) => ({
    index: i,
    kind: 'deep' as GateKind,
    label: `Đáy ${i + 1}`,
    x: (i - 2.5) * 3.8 - 10.5,
    sillY: 4.1,
    width: 2.4,
    height: 3.4,
    flowCoeff: 620,
  })),
  // 6 Cửa xả mặt/tràn (index 6..11) nằm phía trên tràn
  ...Array.from({ length: 6 }, (_, i) => ({
    index: i + 6,
    kind: 'surface' as GateKind,
    label: `Mặt ${i + 1}`,
    x: (i - 2.5) * 3.8 + 11.5,
    sillY: 8.5,
    width: 2.6,
    height: 5.2,
    flowCoeff: 490,
  })),
];

// ---------------------------------------------------------------------------
// 3. Đập Tam Hiệp (Trường Giang) — 77 cửa (22 xả mặt + 23 xả sâu + 32 xả cát/thi công)
// ---------------------------------------------------------------------------
const tamHiepGates: GateSpec[] = [
  // 22 Cửa xả mặt (index 0..21) trải dọc đỉnh đập từ x = -34.65 đến +34.65
  ...Array.from({ length: 22 }, (_, i) => ({
    index: i,
    kind: 'surface' as GateKind,
    label: `Mặt ${i + 1}`,
    x: (i - 10.5) * 3.3,
    sillY: 9.2,
    width: 2.35,
    height: 5.0,
    flowCoeff: 650,
  })),
  // 23 Cửa xả sâu (index 22..44) bố trí tầng giữa thân đập
  ...Array.from({ length: 23 }, (_, i) => ({
    index: i + 22,
    kind: 'deep' as GateKind,
    label: `Sâu ${i + 1}`,
    x: (i - 11) * 3.1,
    sillY: 5.2,
    width: 1.9,
    height: 2.6,
    flowCoeff: 890,
  })),
  // 32 Cửa xả cát & phục vụ thi công (index 45..76) bố trí tầng đáy thấp
  ...Array.from({ length: 32 }, (_, i) => ({
    index: i + 45,
    kind: 'silt' as GateKind,
    label: `Đáy ${i + 1}`,
    x: (i - 15.5) * 2.22,
    sillY: 2.3,
    width: 1.4,
    height: 1.8,
    flowCoeff: 460,
  })),
];

export const DAM_PROFILES: Record<DamId, DamProfile> = {
  song_ba_ha: {
    id: 'song_ba_ha',
    name: 'Thủy điện Sông Ba Hạ',
    location: 'Đắk Lắk · Sông Ba',
    summary: '12 cửa xả tràn · Kỷ lục xả 16.100 m³/s (11/2025)',
    gateCount: 12,
    gateBreakdownText: '12 cửa xả tràn',
    referenceNote: 'Lưu lượng 11/2026: 698,75 – 1.840 m³/s (6–12 cửa); Kỷ lục 19/11/2025: 16.100 m³/s.',
    spillwayHalfWidth: 19.8,
    wingTotalHalfWidth: 47.0,
    gorgeClearHalfW: 23.5,
    downstreamRiverHalfW: 26.0,
    powerhouseX: 29.0,
    crestY: 14.9,
    reservoirMinY: 7.0,
    reservoirMaxSafeY: 14.2,
    reservoirBreachY: 14.85,
    maxPowerMW: 220,
    maxTurbineFlow: 320,
    safeDownstreamFlow: 3800,
    sunnyInflow: 340,
    stormInflow: 3600,
    inflowGustAmp: 95,
    reservoirAreaFactor: 0.00055,
    concreteColor: '#c2c6c9',
    gates: songBaHaGates,
    scenarios: [
      {
        id: 'sbh_6gates',
        label: 'Mở 6 cửa (~1.150 m³/s)',
        description: 'Vận hành 6 cửa giữa + chạy máy (mức 698,75–1.840 m³/s)',
        weather: 'sunny',
        reservoirPercent: 74,
        turbineLoad: 80,
        gatePattern: (i) => (i >= 3 && i <= 8 ? 13 : 0),
      },
      {
        id: 'sbh_12gates',
        label: 'Mở 12 cửa (~1.840 m³/s)',
        description: 'Mở đều 12 cửa xả tràn điều tiết tháng 11/2026',
        weather: 'storm',
        reservoirPercent: 80,
        turbineLoad: 95,
        gatePattern: () => 12,
      },
      {
        id: 'sbh_record',
        label: 'Xả kỷ lục (16.100 m³/s)',
        description: 'Mở 100% cả 12 cửa xả tràn như đỉnh lũ 19/11/2025',
        weather: 'storm',
        reservoirPercent: 96,
        turbineLoad: 100,
        gatePattern: () => 100,
      },
    ],
  },

  hoa_binh: {
    id: 'hoa_binh',
    name: 'Thủy điện Hòa Bình',
    location: 'Hòa Bình · Sông Đà',
    summary: '12 cửa xả (6 xả đáy + 6 xả mặt) · 1.920 MW',
    gateCount: 12,
    gateBreakdownText: '6 cửa xả đáy + 6 cửa xả mặt',
    referenceNote: 'Điều tiết lũ 7–8/2026: 2.791 – 4.400 m³/s; Xả lớn đạt gần 6.978 m³/s.',
    spillwayHalfWidth: 23.8,
    wingTotalHalfWidth: 52.0,
    gorgeClearHalfW: 27.0,
    downstreamRiverHalfW: 28.0,
    powerhouseX: 33.0,
    crestY: 15.6,
    reservoirMinY: 6.5,
    reservoirMaxSafeY: 14.8,
    reservoirBreachY: 15.5,
    maxPowerMW: 1920,
    maxTurbineFlow: 2400,
    safeDownstreamFlow: 5600,
    sunnyInflow: 1450,
    stormInflow: 5400,
    inflowGustAmp: 260,
    reservoirAreaFactor: 0.00028,
    concreteColor: '#b7bdc2',
    gates: hoaBinhGates,
    scenarios: [
      {
        id: 'hb_low',
        label: 'Điều tiết (~2.800 m³/s)',
        description: 'Mở 1 cửa xả đáy + phát điện (~2.791 m³/s)',
        weather: 'sunny',
        reservoirPercent: 74,
        turbineLoad: 65,
        gatePattern: (i) => (i === 2 ? 75 : 0),
      },
      {
        id: 'hb_mid',
        label: 'Xả lũ (~4.400 m³/s)',
        description: 'Mở 2 cửa xả đáy + chạy tối đa 8 tổ máy',
        weather: 'storm',
        reservoirPercent: 82,
        turbineLoad: 95,
        gatePattern: (i) => (i === 2 || i === 3 ? 65 : 0),
      },
      {
        id: 'hb_high',
        label: 'Xả lớn (~6.980 m³/s)',
        description: 'Mở 3 cửa xả đáy + 2 cửa xả mặt đón lũ lớn sông Đà',
        weather: 'storm',
        reservoirPercent: 90,
        turbineLoad: 100,
        gatePattern: (i) => (i >= 1 && i <= 3 ? 85 : i === 8 || i === 9 ? 25 : 0),
      },
    ],
  },

  tam_hiep: {
    id: 'tam_hiep',
    name: 'Đập Tam Hiệp (Three Gorges)',
    location: 'Hồ Bắc · Sông Trường Giang',
    summary: '77 cửa xả (22 mặt + 23 sâu + 32 xả cát) · 22.500 MW',
    gateCount: 77,
    gateBreakdownText: '22 xả mặt · 23 xả sâu · 32 xả cát/thi công',
    referenceNote: 'Xả 41.000 m³/s (mở 7 cửa, 7/2024) đến 49.200 m³/s (mở 11 cửa, 8/2020); Đỉnh lũ 75.000 m³/s.',
    spillwayHalfWidth: 37.5,
    wingTotalHalfWidth: 68.0,
    gorgeClearHalfW: 41.5,
    downstreamRiverHalfW: 40.0,
    powerhouseX: 48.0,
    crestY: 16.8,
    reservoirMinY: 6.5,
    reservoirMaxSafeY: 15.9,
    reservoirBreachY: 16.65,
    maxPowerMW: 22500,
    maxTurbineFlow: 26000,
    safeDownstreamFlow: 52000,
    sunnyInflow: 19500,
    stormInflow: 54000,
    inflowGustAmp: 2800,
    reservoirAreaFactor: 0.000038,
    concreteColor: '#cdd2d6',
    gates: tamHiepGates,
    scenarios: [
      {
        id: 'th_7gates',
        label: 'Mở 7 cửa (~41.000 m³/s)',
        description: 'Xả lũ tháng 7/2024: mở 7 cửa xả sâu + phát điện 22.500 MW',
        weather: 'storm',
        reservoirPercent: 80,
        turbineLoad: 92,
        gatePattern: (i) => (i >= 30 && i <= 36 ? 100 : 0),
      },
      {
        id: 'th_11gates',
        label: 'Mở 11 cửa (~49.200 m³/s)',
        description: 'Xả lũ lịch sử tháng 8/2020: mở 11 cửa xả sâu + tua-bin',
        weather: 'storm',
        reservoirPercent: 85,
        turbineLoad: 100,
        gatePattern: (i) => (i >= 28 && i <= 38 ? 100 : 0),
      },
      {
        id: 'th_peak75k',
        label: 'Đỉnh lũ 75.000 m³/s',
        description: 'Mô phỏng lũ kỷ lục 75.000 m³/s đổ về hồ Tam Hiệp năm 2020',
        weather: 'storm',
        reservoirPercent: 92,
        turbineLoad: 100,
        gatePattern: (i) => (i >= 24 && i <= 42 ? 100 : i >= 5 && i <= 16 ? 70 : 0),
      },
    ],
  },
};

export const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  overview: {
    pos: [56, 34, 62],
    target: [0, 7.5, 10],
    label: 'Tổng quan',
  },
  upstream: {
    pos: [-36, 26, -46],
    target: [0, 10, -4],
    label: 'Thượng lưu',
  },
  spillway: {
    pos: [28, 16, 34],
    target: [0, 7.5, 5],
    label: 'Cửa xả lũ',
  },
  village: {
    pos: [48, 22, 90],
    target: [0, 3.5, 52],
    label: 'Làng hạ lưu',
  },
};

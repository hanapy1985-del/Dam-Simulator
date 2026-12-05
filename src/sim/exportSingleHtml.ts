/**
 * Generates and downloads a standalone single-file HTML version of the
 * 3D Hydroelectric Dam Simulator supporting Sông Ba Hạ (12 gates),
 * Hòa Bình (12 surface/deep gates), and Tam Hiệp (77 gates) via Three.js CDN.
 */
export function downloadStandaloneHtml(): void {
  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Mô phỏng Đập Thủy Điện 3D — Sông Ba Hạ · Hòa Bình · Tam Hiệp</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #081018; color: #e2e8f0; font-family: system-ui, -apple-system, sans-serif; }
    #canvas-wrap { position: fixed; inset: 0; }
    .hud-top { position: fixed; top: 14px; left: 14px; right: 14px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 10px; pointer-events: none; z-index: 10; }
    .card { pointer-events: auto; background: rgba(9, 18, 29, 0.92); border: 1px solid rgba(100, 116, 139, 0.55); border-radius: 12px; padding: 10px 14px; display: flex; flex-direction: column; gap: 8px; }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    .title { font-weight: 700; font-size: 15px; color: #fff; }
    .sub { font-size: 11px; color: #94a3b8; }
    .stat-label { font-size: 11px; color: #94a3b8; }
    .stat-val { font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; color: #38bdf8; }
    .badge { padding: 4px 10px; border-radius: 8px; font-size: 12px; font-weight: 600; border: 1px solid rgba(16,185,129,0.4); color: #6ee7b7; background: rgba(6,78,59,0.5); }
    .badge.warn { border-color: rgba(245,158,11,0.5); color: #fcd34d; background: rgba(120,53,15,0.6); }
    .badge.danger { border-color: rgba(239,68,68,0.6); color: #fca5a5; background: rgba(127,29,29,0.75); }
    .dock { position: fixed; bottom: 14px; left: 50%; transform: translateX(-50%); width: min(1060px, 96vw); background: rgba(9, 18, 29, 0.93); border: 1px solid rgba(100, 116, 139, 0.55); border-radius: 14px; padding: 12px 16px; z-index: 10; }
    .gates-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px 12px; margin-top: 10px; }
    .groups-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-top: 10px; }
    @media (max-width: 768px) { .gates-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } .groups-grid { grid-template-columns: 1fr; } }
    .slider-box { display: flex; flex-direction: column; gap: 3px; font-size: 11px; }
    .slider-head { display: flex; justify-content: space-between; color: #cbd5e1; }
    input[type=range] { width: 100%; accent-color: #38bdf8; cursor: pointer; }
    .btn { background: #1e293b; color: #e2e8f0; border: 1px solid #334155; border-radius: 8px; padding: 5px 10px; font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .btn.active { background: #38bdf8; color: #081018; border-color: #38bdf8; }
    .btn-sc { background: rgba(8, 47, 73, 0.65); color: #bae6fd; border-color: rgba(56, 189, 248, 0.4); font-size: 11px; }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://unpkg.com/three@0.170.0/build/three.module.js",
        "three/addons/": "https://unpkg.com/three@0.170.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <div id="canvas-wrap"></div>
  <div class="hud-top">
    <div class="card">
      <div class="row">
        <button class="btn active" data-dam="song_ba_ha">Sông Ba Hạ · 12 cửa</button>
        <button class="btn" data-dam="hoa_binh">Hòa Bình · 12 cửa</button>
        <button class="btn" data-dam="tam_hiep">Tam Hiệp · 77 cửa</button>
        <div id="ui-status" class="badge">Vận hành an toàn</div>
      </div>
      <div class="row">
        <div>
          <div id="ui-name" class="title">Thủy điện Sông Ba Hạ</div>
          <div id="ui-meta" class="sub">Đắk Lắk · 12 cửa xả tràn</div>
        </div>
        <div><div class="stat-label">Mực nước hồ</div><div id="ui-level" class="stat-val">74.0%</div></div>
        <div><div class="stat-label">Lưu lượng xả</div><div id="ui-flow" class="stat-val">0 m³/s</div></div>
        <div><div class="stat-label">Công suất</div><div id="ui-power" class="stat-val" style="color:#34d399">0 MW</div></div>
      </div>
    </div>
    <div class="card" style="padding:8px;">
      <div class="row" style="gap:6px;">
        <button id="btn-sunny" class="btn active">Nắng ráo</button>
        <button id="btn-storm" class="btn">Mưa bão</button>
        <button id="btn-reset" class="btn">Đặt lại</button>
      </div>
    </div>
  </div>
  <div class="dock">
    <div class="row" style="justify-content:space-between;">
      <div class="slider-box" style="width:220px;"><div class="slider-head"><span>Tua-bin phát điện</span><span id="lbl-tb">80%</span></div><input id="sl-tb" type="range" min="0" max="100" value="80" /></div>
      <div id="scenarios-bar" class="row" style="gap:6px;"></div>
      <div class="row" style="gap:6px;">
        <button id="btn-close-all" class="btn">Đóng hết</button>
        <button id="btn-open-50" class="btn">Mở 50%</button>
        <button id="btn-open-100" class="btn">Xả 100%</button>
      </div>
    </div>
    <div id="gates-panel"></div>
  </div>

  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

    const DAMS = {
      song_ba_ha: {
        name: 'Thủy điện Sông Ba Hạ',
        meta: 'Đắk Lắk · 12 cửa xả tràn · Kỷ lục 16.100 m³/s',
        spillHalfW: 19.8, clearHalfW: 23.5, riverHalfW: 26, crestY: 14.9,
        minY: 7.0, maxSafeY: 14.2, maxMW: 220, maxTurbFlow: 320, safeFlow: 3800,
        sunnyIn: 340, stormIn: 3600, areaFactor: 0.00055,
        gates: Array.from({ length: 12 }, (_, i) => ({ kind: 'surface', label: 'Cửa ' + (i + 1), x: (i - 5.5) * 3.2, sillY: 8.4, w: 2.35, h: 5.4, coeff: 572 })),
        scenarios: [
          { label: 'Mở 6 cửa (~1.150 m³/s)', weather: 'sunny', pct: 74, tb: 80, fn: (i) => (i >= 3 && i <= 8 ? 13 : 0) },
          { label: 'Mở 12 cửa (~1.840 m³/s)', weather: 'storm', pct: 80, tb: 95, fn: () => 12 },
          { label: 'Xả kỷ lục (16.100 m³/s)', weather: 'storm', pct: 96, tb: 100, fn: () => 100 }
        ]
      },
      hoa_binh: {
        name: 'Thủy điện Hòa Bình',
        meta: 'Sông Đà · 6 cửa xả đáy + 6 cửa xả mặt · 1.920 MW',
        spillHalfW: 23.8, clearHalfW: 27.0, riverHalfW: 28, crestY: 15.6,
        minY: 6.5, maxSafeY: 14.8, maxMW: 1920, maxTurbFlow: 2400, safeFlow: 5600,
        sunnyIn: 1450, stormIn: 5400, areaFactor: 0.00028,
        gates: [
          ...Array.from({ length: 6 }, (_, i) => ({ kind: 'deep', label: 'Đáy ' + (i + 1), x: (i - 2.5) * 3.8 - 10.5, sillY: 4.1, w: 2.4, h: 3.4, coeff: 620 })),
          ...Array.from({ length: 6 }, (_, i) => ({ kind: 'surface', label: 'Mặt ' + (i + 1), x: (i - 2.5) * 3.8 + 11.5, sillY: 8.5, w: 2.6, h: 5.2, coeff: 490 }))
        ],
        scenarios: [
          { label: 'Điều tiết (~2.800 m³/s)', weather: 'sunny', pct: 74, tb: 65, fn: (i) => (i === 2 ? 75 : 0) },
          { label: 'Xả lũ (~4.400 m³/s)', weather: 'storm', pct: 82, tb: 95, fn: (i) => (i === 2 || i === 3 ? 65 : 0) },
          { label: 'Xả lớn (~6.980 m³/s)', weather: 'storm', pct: 90, tb: 100, fn: (i) => (i >= 1 && i <= 3 ? 85 : (i === 8 || i === 9 ? 25 : 0)) }
        ]
      },
      tam_hiep: {
        name: 'Đập Tam Hiệp (Three Gorges)',
        meta: 'Trường Giang · 77 cửa (22 mặt + 23 sâu + 32 xả cát) · 22.500 MW',
        spillHalfW: 37.5, clearHalfW: 41.5, riverHalfW: 40, crestY: 16.8,
        minY: 6.5, maxSafeY: 15.9, maxMW: 22500, maxTurbFlow: 26000, safeFlow: 52000,
        sunnyIn: 19500, stormIn: 54000, areaFactor: 0.000038,
        gates: [
          ...Array.from({ length: 22 }, (_, i) => ({ kind: 'surface', label: 'Mặt ' + (i + 1), x: (i - 10.5) * 3.3, sillY: 9.2, w: 2.35, h: 5.0, coeff: 650 })),
          ...Array.from({ length: 23 }, (_, i) => ({ kind: 'deep', label: 'Sâu ' + (i + 1), x: (i - 11) * 3.1, sillY: 5.2, w: 1.9, h: 2.6, coeff: 890 })),
          ...Array.from({ length: 32 }, (_, i) => ({ kind: 'silt', label: 'Đáy ' + (i + 1), x: (i - 15.5) * 2.22, sillY: 2.3, w: 1.4, h: 1.8, coeff: 460 }))
        ],
        scenarios: [
          { label: 'Mở 7 cửa (~41.000 m³/s)', weather: 'storm', pct: 80, tb: 92, fn: (i) => (i >= 30 && i <= 36 ? 100 : 0) },
          { label: 'Mở 11 cửa (~49.200 m³/s)', weather: 'storm', pct: 85, tb: 100, fn: (i) => (i >= 28 && i <= 38 ? 100 : 0) },
          { label: 'Đỉnh lũ 75.000 m³/s', weather: 'storm', pct: 92, tb: 100, inOv: 75000, fn: (i) => (i >= 24 && i <= 42 ? 100 : (i >= 5 && i <= 16 ? 70 : 0)) }
        ]
      }
    };

    const wrap = document.getElementById('canvas-wrap');
    const scene = new THREE.Scene();
    const skySunny = new THREE.Color('#9ecbe6'), skyStorm = new THREE.Color('#273545');
    scene.background = skySunny.clone();
    scene.fog = new THREE.FogExp2('#9ecbe6', 0.0042);

    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.5, 450);
    camera.position.set(56, 34, 62);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    wrap.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 7.5, 10);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.485;

    scene.add(new THREE.HemisphereLight('#bfe4ff', '#3a4a36', 0.75));
    const sun = new THREE.DirectionalLight('#fff2d6', 2.0);
    sun.position.set(52, 70, 42); sun.castShadow = true; scene.add(sun);

    const resWater = new THREE.Mesh(new THREE.PlaneGeometry(190, 145, 48, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#0e587a', roughness: 0.1, metalness: 0.25, transparent: true, opacity: 0.9 }));
    resWater.position.set(0, 12.2, -72.5); scene.add(resWater);
    const riverWater = new THREE.Mesh(new THREE.PlaneGeometry(176, 136, 32, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#14698c', roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.88 }));
    riverWater.position.set(0, 1.2, 76); scene.add(riverWater);

    const P_COUNT = 9000;
    const pPos = new Float32Array(P_COUNT * 3), pCol = new Float32Array(P_COUNT * 3), pVel = new Float32Array(P_COUNT * 3);
    const pAge = new Float32Array(P_COUNT).fill(99), pSplash = new Uint8Array(P_COUNT);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.9, vertexColors: true, transparent: true, opacity: 0.86, depthWrite: false }));
    points.frustumCulled = false; scene.add(points);

    let activeGroup = new THREE.Group(); scene.add(activeGroup);
    let currentId = 'song_ba_ha', profile = DAMS.song_ba_ha;
    let gateTargets = [], gateActuals = [], gateMeshes = [], resPct = 74, turbLoad = 80, weather = 'sunny', rain = 0, downstreamY = 1.2, cursor = 0, inflowOv = null;

    function groundH(x, z, p) {
      const ax = Math.abs(x);
      if (z < 0) {
        const w = p.clearHalfW + Math.min(1, Math.abs(z) / 42) * 22;
        return ax < w ? -4.2 + Math.pow(ax / w, 4) * 6.0 : 1.8 + (ax - w) * 0.85;
      }
      if (z <= 22) {
        const cw = p.clearHalfW + (z / 22) * 3.0;
        return ax < cw ? 0.15 : 2.35 + (ax - cw) * 0.92;
      }
      const d = Math.abs(x - Math.sin((z - 18) * 0.025) * 4.5);
      if (d < p.riverHalfW) return Math.pow(d / p.riverHalfW, 3.6) * 2.45;
      if (d < p.riverHalfW + 18) return 2.45 + ((d - p.riverHalfW) / 18) * 1.15;
      return 3.6 + (d - p.riverHalfW - 18) * 0.66;
    }

    function buildDam(id) {
      currentId = id; profile = DAMS[id]; inflowOv = null;
      scene.remove(activeGroup); activeGroup = new THREE.Group(); scene.add(activeGroup);

      const tGeo = new THREE.PlaneGeometry(300, 300, 110, 110); tGeo.rotateX(-Math.PI / 2);
      const tPos = tGeo.attributes.position, tCol = new Float32Array(tPos.count * 3);
      const c1 = new THREE.Color('#4d5754'), c2 = new THREE.Color('#356134'), c3 = new THREE.Color('#646b70'), tmp = new THREE.Color();
      for (let i = 0; i < tPos.count; i++) {
        const x = tPos.getX(i), z = tPos.getZ(i), y = groundH(x, z, profile);
        tPos.setY(i, y); tmp.copy(y < 2.2 ? c1 : y < 14 ? c2 : c3);
        tCol[i * 3] = tmp.r; tCol[i * 3 + 1] = tmp.g; tCol[i * 3 + 2] = tmp.b;
      }
      tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3)); tGeo.computeVertexNormals();
      const terrain = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
      terrain.receiveShadow = true; activeGroup.add(terrain);

      const conc = new THREE.MeshStandardMaterial({ color: '#b8bec2', roughness: 0.88 });
      const weir = new THREE.Mesh(new THREE.BoxGeometry(profile.spillHalfW * 2, profile.crestY - 3, 12), conc);
      weir.position.set(0, (profile.crestY - 3) / 2 - 2.5, 1.2); activeGroup.add(weir);
      const chute = new THREE.Mesh(new THREE.BoxGeometry(profile.spillHalfW * 2 - 0.6, 2, 15.5), conc);
      chute.position.set(0, 4.4, 8.2); chute.rotation.x = 0.48; activeGroup.add(chute);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(profile.spillHalfW * 2 + 52, 2.2, 7.6), conc);
      crest.position.set(0, profile.crestY, 0); activeGroup.add(crest);

      const gateMat = new THREE.MeshStandardMaterial({ color: '#2b4052', metalness: 0.65, roughness: 0.4 });
      const deepMat = new THREE.MeshStandardMaterial({ color: '#1e3a4c', metalness: 0.7, roughness: 0.35 });
      gateMeshes = profile.gates.map(g => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(g.w, g.h, 0.65), g.kind === 'surface' ? gateMat : deepMat);
        m.position.set(g.x, g.sillY + g.h * 0.5, g.kind === 'surface' ? -0.4 : g.kind === 'deep' ? 7.0 : 7.3);
        activeGroup.add(m); return m;
      });

      const houseBody = new THREE.BoxGeometry(3.4, 2.2, 2.8), houseRoof = new THREE.ConeGeometry(2.6, 1.7, 4).rotateY(Math.PI / 4);
      const wM = new THREE.MeshStandardMaterial({ color: '#e5dfd3' }), rM = new THREE.MeshStandardMaterial({ color: '#9f3e2b' });
      [-1, 1].forEach(side => [44, 56, 68].forEach(hz => {
        const hx = side * (profile.riverHalfW + 6.5);
        const hg = new THREE.Group();
        const b = new THREE.Mesh(houseBody, wM); b.position.y = 1.1; hg.add(b);
        const r = new THREE.Mesh(houseRoof, rM); r.position.y = 3.0; hg.add(r);
        hg.position.set(hx, groundH(hx, hz, profile) - 0.1, hz); activeGroup.add(hg);
      }));

      const sc0 = profile.scenarios[0];
      resPct = sc0.pct; turbLoad = sc0.tb; weather = sc0.weather;
      gateTargets = profile.gates.map((_, i) => sc0.fn(i));
      gateActuals = [...gateTargets];
      pAge.fill(99);
      camera.position.set(id === 'tam_hiep' ? 74 : 56, id === 'tam_hiep' ? 42 : 34, id === 'tam_hiep' ? 80 : 62);
      renderControls();
    }

    function renderControls() {
      document.getElementById('ui-name').textContent = profile.name;
      document.getElementById('ui-meta').textContent = profile.meta;
      document.getElementById('sl-tb').value = turbLoad;
      document.getElementById('lbl-tb').textContent = turbLoad + '%';
      document.getElementById('btn-sunny').classList.toggle('active', weather === 'sunny');
      document.getElementById('btn-storm').classList.toggle('active', weather === 'storm');

      const scBar = document.getElementById('scenarios-bar');
      scBar.innerHTML = '';
      profile.scenarios.forEach(sc => {
        const b = document.createElement('button'); b.className = 'btn btn-sc'; b.textContent = sc.label;
        b.onclick = () => {
          weather = sc.weather; resPct = sc.pct; turbLoad = sc.tb; inflowOv = sc.inOv || null;
          gateTargets = profile.gates.map((_, i) => sc.fn(i));
          renderControls();
        };
        scBar.appendChild(b);
      });

      const panel = document.getElementById('gates-panel');
      panel.innerHTML = '';
      if (profile.gates.length <= 12) {
        panel.className = 'gates-grid';
        profile.gates.forEach((g, i) => {
          const box = document.createElement('div'); box.className = 'slider-box';
          box.innerHTML = '<div class="slider-head"><span>' + g.label + '</span><span id="lg-' + i + '">' + gateTargets[i] + '%</span></div><input type="range" min="0" max="100" value="' + gateTargets[i] + '" />';
          box.querySelector('input').oninput = (e) => { gateTargets[i] = Number(e.target.value); box.querySelector('#lg-' + i).textContent = gateTargets[i] + '%'; };
          panel.appendChild(box);
        });
      } else {
        panel.className = 'groups-grid';
        [['surface', '22 Cửa xả mặt'], ['deep', '23 Cửa xả sâu'], ['silt', '32 Cửa xả cát']].forEach(([kind, title]) => {
          const idxs = profile.gates.map((g, i) => g.kind === kind ? i : -1).filter(i => i >= 0);
          const avg = Math.round(idxs.reduce((s, i) => s + gateTargets[i], 0) / idxs.length);
          const box = document.createElement('div'); box.className = 'slider-box';
          box.innerHTML = '<div class="slider-head"><span>' + title + '</span><span id="lgrp-' + kind + '">' + avg + '%</span></div><input type="range" min="0" max="100" value="' + avg + '" />';
          box.querySelector('input').oninput = (e) => {
            const v = Number(e.target.value);
            idxs.forEach(i => { gateTargets[i] = v; });
            box.querySelector('#lgrp-' + kind).textContent = v + '%';
          };
          panel.appendChild(box);
        });
      }
    }

    document.querySelectorAll('[data-dam]').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('[data-dam]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        buildDam(btn.dataset.dam);
      };
    });
    document.getElementById('btn-close-all').onclick = () => { gateTargets.fill(0); renderControls(); };
    document.getElementById('btn-open-50').onclick = () => { gateTargets.fill(50); renderControls(); };
    document.getElementById('btn-open-100').onclick = () => { gateTargets.fill(100); renderControls(); };
    document.getElementById('sl-tb').oninput = (e) => { turbLoad = Number(e.target.value); document.getElementById('lbl-tb').textContent = turbLoad + '%'; };
    document.getElementById('btn-sunny').onclick = () => { weather = 'sunny'; inflowOv = null; renderControls(); };
    document.getElementById('btn-storm').onclick = () => { weather = 'storm'; renderControls(); };
    document.getElementById('btn-reset').onclick = () => buildDam(currentId);

    const cBlue = new THREE.Color('#0a5c91'), cFoam = new THREE.Color('#f4fbff'), cMix = new THREE.Color();
    const clock = new THREE.Clock();

    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      rain = THREE.MathUtils.damp(rain, weather === 'storm' ? 1 : 0, 2, dt);
      scene.background.copy(skySunny).lerp(skyStorm, rain);
      scene.fog.color.copy(scene.background);

      const resY = profile.minY + (resPct / 100) * (profile.maxSafeY - profile.minY);
      resWater.position.y = resY;

      let spillFlow = 0;
      const emitScale = profile.gates.length > 20 ? 0.35 : 1;
      for (let i = 0; i < profile.gates.length; i++) {
        const g = profile.gates[i];
        gateActuals[i] = THREE.MathUtils.damp(gateActuals[i], gateTargets[i], 4.5, dt);
        gateMeshes[i].position.y = g.sillY + g.h * 0.5 + (gateActuals[i] / 100) * (g.kind === 'surface' ? g.h * 0.88 : g.h * 0.72);
        const head = Math.max(0, resY - g.sillY);
        const openFrac = gateActuals[i] / 100;
        spillFlow += head > 0.05 ? g.coeff * openFrac * Math.sqrt(head) : 0;

        if (head > 0.1 && gateActuals[i] > 2) {
          const n = Math.max(1, Math.round(openFrac * 6 * emitScale));
          for (let s = 0; s < n; s++) {
            const idx = cursor; cursor = (cursor + 1) % P_COUNT;
            const i3 = idx * 3;
            pPos[i3] = g.x + (Math.random() - 0.5) * g.w * 0.85;
            pPos[i3 + 1] = g.sillY + 0.3 + Math.random() * 0.8;
            pPos[i3 + 2] = g.kind === 'surface' ? 0.8 : 7.5;
            pVel[i3] = (Math.random() - 0.5) * 1.1;
            pVel[i3 + 1] = g.kind === 'surface' ? -2.0 : (g.kind === 'deep' ? -0.6 : -0.2);
            pVel[i3 + 2] = (g.kind === 'deep' ? 8.5 : 5.5) + Math.sqrt(head) * 3.2 * (0.4 + 0.6 * openFrac);
            pAge[idx] = 0; pSplash[idx] = 0;
          }
        }
      }

      for (let i = 0; i < P_COUNT; i++) {
        if (pAge[i] > 2.4) { pPos[i * 3 + 1] = -999; continue; }
        const i3 = i * 3; pAge[i] += dt;
        pVel[i3 + 1] -= 19 * dt;
        pPos[i3] += pVel[i3] * dt; pPos[i3 + 1] += pVel[i3 + 1] * dt; pPos[i3 + 2] += pVel[i3 + 2] * dt;
        if (pPos[i3 + 1] <= downstreamY + 0.15 && !pSplash[i]) {
          pSplash[i] = 1; pPos[i3 + 1] = downstreamY + 0.2;
          pVel[i3] = (Math.random() - 0.5) * 6; pVel[i3 + 1] = 2 + Math.random() * 4;
        }
        cMix.copy(cBlue).lerp(cFoam, pSplash[i] ? 1 : Math.min(1, (8.6 - pPos[i3 + 1]) / 6));
        pCol[i3] = cMix.r; pCol[i3 + 1] = cMix.g; pCol[i3 + 2] = cMix.b;
      }
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.color.needsUpdate = true;

      const turbFlow = resPct > 12 ? (turbLoad / 100) * profile.maxTurbFlow : 0;
      const outflow = Math.round(spillFlow + turbFlow);
      const inflow = inflowOv || (weather === 'storm' ? profile.stormIn : profile.sunnyIn);
      resPct = THREE.MathUtils.clamp(resPct + (inflow - outflow) * profile.areaFactor * dt, 5, 108);

      const targetRiverY = 1.2 + Math.min(3.5, (outflow / profile.safeFlow) * 1.45);
      downstreamY = THREE.MathUtils.damp(downstreamY, targetRiverY, 1.5, dt);
      riverWater.position.y = downstreamY;

      const mw = Math.round((turbLoad / 100) * profile.maxMW * Math.min(1, resPct / 85));
      document.getElementById('ui-level').textContent = resPct.toFixed(1) + '%';
      document.getElementById('ui-flow').textContent = outflow.toLocaleString('vi-VN') + ' m³/s';
      document.getElementById('ui-power').textContent = mw.toLocaleString('vi-VN') + ' MW';

      const st = document.getElementById('ui-status');
      if (resPct >= 96) { st.textContent = 'Nguy cơ vỡ đập!'; st.className = 'badge danger'; }
      else if (downstreamY > 2.65) { st.textContent = 'Ngập lụt hạ lưu!'; st.className = 'badge warn'; }
      else { st.textContent = 'Vận hành an toàn'; st.className = 'badge'; }

      controls.update();
      renderer.render(scene, camera);
    }

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
    buildDam('song_ba_ha');
    animate();
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'hydroelectric-dam-simulator.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

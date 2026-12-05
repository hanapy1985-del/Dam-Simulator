import * as THREE from 'three';

export interface ProceduralTextureSet {
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  steelGateMap: THREE.CanvasTexture;
  particleSprite: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates all procedural CanvasTextures in memory with proper SRGB color space
 * and anisotropic filtering so there are zero external network asset dependencies.
 */
export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const concreteMap = makeConcreteTexture(maxAnisotropy);
  const concreteBump = makeConcreteBumpTexture(maxAnisotropy);
  const steelGateMap = makeSteelGateTexture(maxAnisotropy);
  const particleSprite = makeSoftParticleSprite();
  const asphaltMap = makeAsphaltTexture(maxAnisotropy);

  return {
    concreteMap,
    concreteBump,
    steelGateMap,
    particleSprite,
    asphaltMap,
    dispose: () => {
      concreteMap.dispose();
      concreteBump.dispose();
      steelGateMap.dispose();
      particleSprite.dispose();
      asphaltMap.dispose();
    },
  };
}

function makeConcreteTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base weathered concrete grey
  ctx.fillStyle = '#8b9094';
  ctx.fillRect(0, 0, size, size);

  // Subtle aggregate grain
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 115 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 4}, 0.28)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Horizontal formwork panel seams
  ctx.strokeStyle = 'rgba(42, 48, 54, 0.35)';
  ctx.lineWidth = 2;
  const rows = 8;
  for (let r = 0; r < rows; r++) {
    const y = (r / rows) * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    // Vertical joint offsets
    const cols = 4;
    const offset = (r % 2) * (size / (cols * 2));
    for (let c = 0; c < cols; c++) {
      const x = ((c / cols) * size + offset) % size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + size / rows);
      ctx.stroke();
    }
  }

  // Vertical water-runoff stain streaks
  for (let i = 0; i < 36; i++) {
    const x = Math.random() * size;
    const w = 6 + Math.random() * 18;
    const h = 80 + Math.random() * 280;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(38, 48, 44, 0.22)');
    grad.addColorStop(1, 'rgba(38, 48, 44, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, Math.random() * (size - h), w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.anisotropy = anisotropy;
  return tex;
}

function makeConcreteBumpTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 7000; i++) {
    const v = 95 + Math.floor(Math.random() * 65);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 2;
  for (let r = 0; r < 8; r++) {
    const y = (r / 8) * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.anisotropy = anisotropy;
  return tex;
}

function makeSteelGateTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Industrial dark teal-slate steel paint
  ctx.fillStyle = '#273847';
  ctx.fillRect(0, 0, size, size);

  // Horizontal structural ribs
  for (let y = 32; y < size; y += 64) {
    ctx.fillStyle = 'rgba(15, 23, 32, 0.55)';
    ctx.fillRect(0, y, size, 10);
    ctx.fillStyle = 'rgba(125, 155, 178, 0.22)';
    ctx.fillRect(0, y - 3, size, 3);
  }

  // Bottom yellow-black hazard chevron stripe
  const stripeY = size - 54;
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, stripeY, size, 54);
  ctx.fillStyle = '#18181b';
  for (let x = -64; x < size + 64; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, stripeY);
    ctx.lineTo(x + 24, stripeY);
    ctx.lineTo(x - 10, size);
    ctx.lineTo(x - 34, size);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle rivets
  ctx.fillStyle = 'rgba(180, 200, 215, 0.35)';
  for (let y = 18; y < stripeY - 12; y += 64) {
    for (let x = 16; x < size; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function makeAsphaltTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#333a42';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4500; i++) {
    const v = 38 + Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  // Dashed center roadway line
  ctx.fillStyle = '#facc15';
  for (let x = 12; x < size; x += 48) {
    ctx.fillRect(x, size / 2 - 4, 24, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 1);
  tex.anisotropy = anisotropy;
  return tex;
}

function makeSoftParticleSprite(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    2,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

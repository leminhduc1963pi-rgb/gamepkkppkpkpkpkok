import * as THREE from 'three';

export interface ProceduralTextureSet {
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  grassAlbedo: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  metalAlbedo: THREE.CanvasTexture;
  metalRoughness: THREE.CanvasTexture;
  runeEmissive: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeat = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(Math.max(1, maxAnisotropy), 8);

  // 1. Stone Masonry Albedo & Bump
  const [stoneC, sCtx] = makeCanvas(256);
  const [stoneBumpC, sbCtx] = makeCanvas(256);
  const rand = seededRand(4049);

  sCtx.fillStyle = '#5f6774';
  sCtx.fillRect(0, 0, 256, 256);
  sbCtx.fillStyle = '#555555';
  sbCtx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = 256 / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const shade = 82 + Math.floor(rand() * 34);
      const warm = Math.floor(rand() * 10);
      sCtx.fillStyle = `rgb(${shade + warm}, ${shade + 4}, ${shade + 10})`;
      sCtx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);

      const bumpShade = 135 + Math.floor(rand() * 75);
      sbCtx.fillStyle = `rgb(${bumpShade},${bumpShade},${bumpShade})`;
      sbCtx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);
    }
  }
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const a = rand() * 0.14;
    sCtx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(10,12,18,${a})`;
    sCtx.fillRect(x, y, 2, 2);
  }

  // 2. Grass / Ground Detail Albedo
  const [grassC, gCtx] = makeCanvas(256);
  gCtx.fillStyle = '#8b997a';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const g = 125 + Math.floor(rand() * 70);
    gCtx.fillStyle = `rgba(${g - 18}, ${g}, ${g - 28}, 0.25)`;
    gCtx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }

  // 3. Tree Bark Albedo
  const [barkC, bCtx] = makeCanvas(128);
  bCtx.fillStyle = '#4e392a';
  bCtx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 4) {
    const v = 50 + Math.floor(rand() * 45);
    bCtx.fillStyle = `rgb(${v + 20}, ${v + 5}, ${v - 8})`;
    bCtx.fillRect(x, 0, 2 + rand() * 2, 128);
  }
  for (let i = 0; i < 300; i++) {
    bCtx.fillStyle = 'rgba(20,12,8,0.28)';
    bCtx.fillRect(rand() * 128, rand() * 128, 2, 12 + rand() * 16);
  }

  // 4. Smooth Forged / Satin Armor Metal Albedo + Roughness (no horizontal scanline banding)
  const [metalC, mCtx] = makeCanvas(256);
  const [metalRC, mrCtx] = makeCanvas(256);
  const mGrad = mCtx.createLinearGradient(0, 0, 256, 256);
  mGrad.addColorStop(0, '#d8dfe9');
  mGrad.addColorStop(0.5, '#cbd4e1');
  mGrad.addColorStop(1, '#dce3ed');
  mCtx.fillStyle = mGrad;
  mCtx.fillRect(0, 0, 256, 256);
  mrCtx.fillStyle = '#5c5c5c';
  mrCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 3 + rand() * 9;
    const shade = 205 + Math.floor(rand() * 34);
    mCtx.fillStyle = `rgba(${shade},${shade + 3},${shade + 7},0.06)`;
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();

    const rVal = 82 + Math.floor(rand() * 24);
    mrCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.16)`;
    mrCtx.beginPath();
    mrCtx.arc(x, y, r, 0, Math.PI * 2);
    mrCtx.fill();
  }

  // 5. Ancient Rune Emissive Texture
  const [runeC, rCtx] = makeCanvas(256);
  rCtx.fillStyle = '#000000';
  rCtx.fillRect(0, 0, 256, 256);
  rCtx.strokeStyle = '#38bdf8';
  rCtx.lineWidth = 5;
  rCtx.beginPath();
  rCtx.arc(128, 128, 92, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.beginPath();
  rCtx.arc(128, 128, 66, 0, Math.PI * 2);
  rCtx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    rCtx.beginPath();
    rCtx.moveTo(128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66);
    rCtx.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
    rCtx.stroke();
  }
  rCtx.beginPath();
  rCtx.moveTo(128, 70);
  rCtx.lineTo(176, 128);
  rCtx.lineTo(128, 186);
  rCtx.lineTo(80, 128);
  rCtx.closePath();
  rCtx.stroke();

  // 6. Soft Glow Sprite (particles & spell cores)
  const [glowC, glCtx] = makeCanvas(128);
  const grad = glCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  glCtx.fillStyle = grad;
  glCtx.fillRect(0, 0, 128, 128);

  // 7. Contact Shadow Sprite
  const [shadC, shCtx] = makeCanvas(128);
  const sGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sGrad.addColorStop(0, 'rgba(0,0,0,0.85)');
  sGrad.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  sGrad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = sGrad;
  shCtx.fillRect(0, 0, 128, 128);

  const softGlow = new THREE.CanvasTexture(glowC);
  softGlow.colorSpace = THREE.SRGBColorSpace;
  softGlow.needsUpdate = true;

  const contactShadow = new THREE.CanvasTexture(shadC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  return {
    stoneAlbedo: finishTexture(stoneC, aniso, true, 2),
    stoneBump: finishTexture(stoneBumpC, aniso, false, 2),
    grassAlbedo: finishTexture(grassC, aniso, true, 16),
    barkAlbedo: finishTexture(barkC, aniso, true, 1),
    metalAlbedo: finishTexture(metalC, aniso, true, 1),
    metalRoughness: finishTexture(metalRC, aniso, false, 1),
    runeEmissive: finishTexture(runeC, aniso, true, 1),
    softGlow,
    contactShadow,
  };
}

export function disposeProceduralTextures(set: ProceduralTextureSet) {
  Object.values(set).forEach((tex) => tex.dispose());
}

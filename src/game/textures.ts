import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureLibrary {
  woodFloor: THREE.CanvasTexture;
  darkWood: THREE.CanvasTexture;
  wallpaper: THREE.CanvasTexture;
  basementWall: THREE.CanvasTexture;
  basementFloor: THREE.CanvasTexture;
  ceilingPlaster: THREE.CanvasTexture;
  grannyGown: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  frontDoor: THREE.CanvasTexture;
  rug: THREE.CanvasTexture;
  paintingPortrait: THREE.CanvasTexture;
  dispose: () => void;
}

export function createTextureLibrary(maxAnisotropy: number): TextureLibrary {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const created: THREE.Texture[] = [];

  // 1. Aged Creaky Oak Floorboards
  const [floorC, floorCtx] = makeCanvas(512, 512);
  floorCtx.fillStyle = '#312115';
  floorCtx.fillRect(0, 0, 512, 512);
  const plankCount = 8;
  const plankH = 512 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    const tone = 34 + ((i * 19) % 22);
    floorCtx.fillStyle = `rgb(${tone + 14}, ${tone}, ${Math.max(10, tone - 12)})`;
    floorCtx.fillRect(0, y + 2, 512, plankH - 3);
    // Wood grain streaks
    for (let g = 0; g < 18; g++) {
      floorCtx.strokeStyle = `rgba(18, 10, 6, ${0.15 + (g % 3) * 0.08})`;
      floorCtx.lineWidth = 1 + (g % 2);
      floorCtx.beginPath();
      const gy = y + 4 + ((g * 7) % (plankH - 8));
      floorCtx.moveTo(0, gy);
      floorCtx.bezierCurveTo(170, gy + ((g % 3) - 1) * 4, 340, gy - ((g % 3) - 1) * 4, 512, gy);
      floorCtx.stroke();
    }
    // Seam + staggered vertical joint
    floorCtx.fillStyle = '#120b07';
    floorCtx.fillRect(0, y, 512, 2);
    const jointX = ((i * 173 + 80) % 440) + 32;
    floorCtx.fillRect(jointX, y, 2, plankH);
    // Nail heads
    floorCtx.fillStyle = '#1b1410';
    floorCtx.fillRect(jointX - 8, y + 10, 3, 3);
    floorCtx.fillRect(jointX - 8, y + plankH - 13, 3, 3);
  }
  // Grime patches
  for (let s = 0; s < 16; s++) {
    const grad = floorCtx.createRadialGradient(
      (s * 97) % 512,
      (s * 149) % 512,
      4,
      (s * 97) % 512,
      (s * 149) % 512,
      48
    );
    grad.addColorStop(0, 'rgba(10, 8, 6, 0.36)');
    grad.addColorStop(1, 'rgba(10, 8, 6, 0)');
    floorCtx.fillStyle = grad;
    floorCtx.fillRect(0, 0, 512, 512);
  }
  const woodFloor = finalizeColorTexture(floorC, aniso, 5, 5);
  created.push(woodFloor);

  // 2. Dark Furniture Wood
  const [dwC, dwCtx] = makeCanvas(256, 256);
  dwCtx.fillStyle = '#291a10';
  dwCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    dwCtx.strokeStyle = `rgba(14, 7, 4, ${0.2 + (i % 4) * 0.1})`;
    dwCtx.lineWidth = 1.5;
    dwCtx.beginPath();
    dwCtx.moveTo(0, i * 6.4);
    dwCtx.lineTo(256, i * 6.4 + Math.sin(i) * 3);
    dwCtx.stroke();
  }
  const darkWood = finalizeColorTexture(dwC, aniso, 1, 1);
  created.push(darkWood);

  // 3. Peeling Stained Victorian Wallpaper
  const [wpC, wpCtx] = makeCanvas(512, 512);
  wpCtx.fillStyle = '#474333';
  wpCtx.fillRect(0, 0, 512, 512);
  // Vertical stripes
  for (let x = 0; x < 512; x += 32) {
    wpCtx.fillStyle = x % 64 === 0 ? 'rgba(28, 26, 19, 0.25)' : 'rgba(92, 84, 62, 0.14)';
    wpCtx.fillRect(x, 0, 16, 512);
  }
  // Damask diamond motifs
  wpCtx.strokeStyle = 'rgba(26, 24, 17, 0.35)';
  wpCtx.lineWidth = 2;
  for (let y = 32; y < 512; y += 64) {
    for (let x = 32; x < 512; x += 64) {
      wpCtx.beginPath();
      wpCtx.moveTo(x, y - 16);
      wpCtx.lineTo(x + 12, y);
      wpCtx.lineTo(x, y + 16);
      wpCtx.lineTo(x - 12, y);
      wpCtx.closePath();
      wpCtx.stroke();
    }
  }
  // Mold & water damage
  for (let s = 0; s < 20; s++) {
    const gx = (s * 131) % 512;
    const gy = (s * 197) % 512;
    const grad = wpCtx.createRadialGradient(gx, gy, 5, gx, gy, 60);
    grad.addColorStop(0, 'rgba(18, 20, 14, 0.42)');
    grad.addColorStop(1, 'rgba(18, 20, 14, 0)');
    wpCtx.fillStyle = grad;
    wpCtx.fillRect(0, 0, 512, 512);
  }
  // Wainscoting dark wood lower trim
  wpCtx.fillStyle = '#241810';
  wpCtx.fillRect(0, 390, 512, 122);
  wpCtx.fillStyle = '#140d08';
  wpCtx.fillRect(0, 386, 512, 6);
  const wallpaper = finalizeColorTexture(wpC, aniso, 2, 1);
  created.push(wallpaper);

  // 4. Basement Damp Concrete & Brick Wall
  const [bwC, bwCtx] = makeCanvas(512, 512);
  bwCtx.fillStyle = '#2c2f30';
  bwCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    const offset = (row % 2) * 32;
    for (let col = -1; col < 9; col++) {
      const x = col * 64 + offset;
      const shade = 38 + ((row * 13 + col * 29) % 18);
      bwCtx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 4})`;
      bwCtx.fillRect(x + 2, y + 2, 60, 28);
    }
  }
  for (let s = 0; s < 24; s++) {
    const gx = (s * 89) % 512;
    const gy = (s * 143) % 512;
    const grad = bwCtx.createRadialGradient(gx, gy, 4, gx, gy, 55);
    grad.addColorStop(0, 'rgba(12, 18, 14, 0.5)');
    grad.addColorStop(1, 'rgba(12, 18, 14, 0)');
    bwCtx.fillStyle = grad;
    bwCtx.fillRect(0, 0, 512, 512);
  }
  const basementWall = finalizeColorTexture(bwC, aniso, 3, 1);
  created.push(basementWall);

  // 5. Basement Cracked Concrete Floor
  const [bfC, bfCtx] = makeCanvas(512, 512);
  bfCtx.fillStyle = '#252728';
  bfCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 600; i++) {
    const v = 25 + (i % 24);
    bfCtx.fillStyle = `rgba(${v}, ${v}, ${v + 2}, 0.25)`;
    bfCtx.fillRect((i * 73) % 512, (i * 137) % 512, 6, 6);
  }
  bfCtx.strokeStyle = 'rgba(10, 10, 12, 0.7)';
  bfCtx.lineWidth = 2;
  bfCtx.beginPath();
  bfCtx.moveTo(40, 20);
  bfCtx.lineTo(140, 150);
  bfCtx.lineTo(290, 240);
  bfCtx.lineTo(420, 460);
  bfCtx.stroke();
  const basementFloor = finalizeColorTexture(bfC, aniso, 4, 4);
  created.push(basementFloor);

  // 6. Ceiling Plaster
  const [cpC, cpCtx] = makeCanvas(256, 256);
  cpCtx.fillStyle = '#36322b';
  cpCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 12; i++) {
    const grad = cpCtx.createRadialGradient(
      (i * 67) % 256,
      (i * 101) % 256,
      4,
      (i * 67) % 256,
      (i * 101) % 256,
      45
    );
    grad.addColorStop(0, 'rgba(16, 14, 10, 0.35)');
    grad.addColorStop(1, 'rgba(16, 14, 10, 0)');
    cpCtx.fillStyle = grad;
    cpCtx.fillRect(0, 0, 256, 256);
  }
  const ceilingPlaster = finalizeColorTexture(cpC, aniso, 4, 4);
  created.push(ceilingPlaster);

  // 7. Granny's Tattered Floral Nightgown
  const [ggC, ggCtx] = makeCanvas(256, 256);
  ggCtx.fillStyle = '#5d5b54';
  ggCtx.fillRect(0, 0, 256, 256);
  for (let y = 16; y < 256; y += 32) {
    for (let x = 16; x < 256; x += 32) {
      ggCtx.fillStyle = 'rgba(110, 82, 86, 0.45)';
      ggCtx.beginPath();
      ggCtx.arc(x, y, 5, 0, Math.PI * 2);
      ggCtx.fill();
    }
  }
  // Dark grime & dried blood stains
  for (let s = 0; s < 10; s++) {
    const grad = ggCtx.createRadialGradient(
      (s * 71) % 256,
      (s * 113) % 256,
      4,
      (s * 71) % 256,
      (s * 113) % 256,
      36
    );
    grad.addColorStop(0, s % 2 === 0 ? 'rgba(60, 12, 12, 0.55)' : 'rgba(15, 14, 12, 0.5)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ggCtx.fillStyle = grad;
    ggCtx.fillRect(0, 0, 256, 256);
  }
  const grannyGown = finalizeColorTexture(ggC, aniso, 1, 1);
  created.push(grannyGown);

  // 8. Shipping Crate Wood
  const [crC, crCtx] = makeCanvas(256, 256);
  crCtx.fillStyle = '#593e24';
  crCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    crCtx.fillStyle = i % 2 === 0 ? '#50361e' : '#614328';
    crCtx.fillRect(0, i * 42, 256, 40);
  }
  crCtx.strokeStyle = '#3c2614';
  crCtx.lineWidth = 24;
  crCtx.strokeRect(12, 12, 232, 232);
  crCtx.beginPath();
  crCtx.moveTo(16, 16);
  crCtx.lineTo(240, 240);
  crCtx.stroke();
  const crateWood = finalizeColorTexture(crC, aniso, 1, 1);
  created.push(crateWood);

  // 9. Heavy Scratched Front Exit Door
  const [fdC, fdCtx] = makeCanvas(256, 512);
  fdCtx.fillStyle = '#361f12';
  fdCtx.fillRect(0, 0, 256, 512);
  fdCtx.strokeStyle = '#201108';
  fdCtx.lineWidth = 8;
  fdCtx.strokeRect(24, 30, 92, 180);
  fdCtx.strokeRect(140, 30, 92, 180);
  fdCtx.strokeRect(24, 245, 92, 230);
  fdCtx.strokeRect(140, 245, 92, 230);
  // Claw scratches
  fdCtx.strokeStyle = 'rgba(130, 95, 70, 0.55)';
  fdCtx.lineWidth = 2;
  for (let k = 0; k < 5; k++) {
    fdCtx.beginPath();
    fdCtx.moveTo(50 + k * 8, 220);
    fdCtx.lineTo(75 + k * 7, 305);
    fdCtx.stroke();
  }
  const frontDoor = finalizeColorTexture(fdC, aniso, 1, 1);
  created.push(frontDoor);

  // 10. Faded Victorian Parlor Rug
  const [rgC, rgCtx] = makeCanvas(512, 512);
  rgCtx.fillStyle = '#4a1b1b';
  rgCtx.fillRect(0, 0, 512, 512);
  rgCtx.strokeStyle = '#8b6e3c';
  rgCtx.lineWidth = 18;
  rgCtx.strokeRect(24, 24, 464, 464);
  rgCtx.strokeStyle = '#2c1816';
  rgCtx.lineWidth = 8;
  rgCtx.strokeRect(52, 52, 408, 408);
  rgCtx.fillStyle = '#2d1414';
  rgCtx.beginPath();
  rgCtx.arc(256, 256, 110, 0, Math.PI * 2);
  rgCtx.fill();
  rgCtx.strokeStyle = '#73592f';
  rgCtx.lineWidth = 6;
  rgCtx.stroke();
  const rug = finalizeColorTexture(rgC, aniso, 1, 1);
  created.push(rug);

  // 11. Creepy Portrait Painting
  const [ptC, ptCtx] = makeCanvas(256, 320);
  ptCtx.fillStyle = '#141210';
  ptCtx.fillRect(0, 0, 256, 320);
  // Silhouette figure
  ptCtx.fillStyle = '#2d2824';
  ptCtx.beginPath();
  ptCtx.arc(128, 118, 46, 0, Math.PI * 2);
  ptCtx.fill();
  ptCtx.fillRect(68, 165, 120, 140);
  // Pale eerie eyes
  ptCtx.fillStyle = '#d4ccb8';
  ptCtx.beginPath();
  ptCtx.arc(110, 112, 5, 0, Math.PI * 2);
  ptCtx.arc(146, 112, 5, 0, Math.PI * 2);
  ptCtx.fill();
  // Ornate frame border
  ptCtx.strokeStyle = '#5c4623';
  ptCtx.lineWidth = 16;
  ptCtx.strokeRect(8, 8, 240, 304);
  const paintingPortrait = finalizeColorTexture(ptC, aniso, 1, 1);
  created.push(paintingPortrait);

  return {
    woodFloor,
    darkWood,
    wallpaper,
    basementWall,
    basementFloor,
    ceilingPlaster,
    grannyGown,
    crateWood,
    frontDoor,
    rug,
    paintingPortrait,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}

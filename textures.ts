import * as THREE from 'three';

export interface TextureBundle {
  roadAsphalt: THREE.CanvasTexture;
  bazaarBrick: THREE.CanvasTexture;
  railwayBallast: THREE.CanvasTexture;
  villageDirt: THREE.CanvasTexture;
  mountainBridge: THREE.CanvasTexture;
  truckArtPanel: THREE.CanvasTexture;
  truckArtGreen: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  mustardField: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  warningStripe: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  buildingFacade: THREE.CanvasTexture;
  sidewalkTile: THREE.CanvasTexture;
  curbStripe: THREE.CanvasTexture;
  husainLogo: THREE.Texture;
  snowflake: THREE.CanvasTexture;
  banners: Record<string, THREE.CanvasTexture>;
  signs: Record<string, THREE.CanvasTexture>;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  wrap = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function drawRoadAsphalt(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#33363A';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 38 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Slight tire wear bands in 3 lanes
  ctx.fillStyle = 'rgba(20, 22, 24, 0.28)';
  ctx.fillRect(58, 0, 88, 512);
  ctx.fillRect(212, 0, 88, 512);
  ctx.fillRect(366, 0, 88, 512);

  // Outer yellow/white curbs
  ctx.fillStyle = '#D9B146';
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(498, 0, 14, 512);

  // Dashed lane separators for 3 lanes
  ctx.fillStyle = '#EAE6DC';
  const dividers = [171, 341];
  for (const dx of dividers) {
    for (let y = 16; y < 512; y += 96) {
      ctx.fillRect(dx - 5, y, 10, 52);
    }
  }

  return finalizeTexture(c, maxAniso, 1, 2);
}

function drawBazaarBrick(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#75533E';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 8;
  const rh = 512 / rows;
  const cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw / 2;
    for (let col = -1; col <= cols; col++) {
      const shade = 110 + ((r * 17 + col * 31) % 34);
      const red = Math.min(255, shade + 24);
      const grn = Math.min(255, shade - 4);
      const blu = Math.min(255, shade - 22);
      ctx.fillStyle = `rgb(${red},${grn},${blu})`;
      ctx.fillRect(col * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }

  // Painted geometric lane guides for visibility
  ctx.fillStyle = 'rgba(245, 194, 92, 0.72)';
  for (const dx of [171, 341]) {
    for (let y = 14; y < 512; y += 92) {
      ctx.fillRect(dx - 4, y, 8, 44);
    }
  }
  ctx.fillStyle = '#0D5C3A';
  ctx.fillRect(0, 0, 12, 512);
  ctx.fillRect(500, 0, 12, 512);

  return finalizeTexture(c, maxAniso, 1, 2);
}

function drawRailwayBallast(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#62594E';
  ctx.fillRect(0, 0, 512, 512);

  // Crushed gravel stones
  for (let i = 0; i < 8500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 68 + Math.floor(Math.random() * 68);
    ctx.fillStyle = `rgb(${v + 6},${v},${v - 8})`;
    ctx.fillRect(x, y, 3, 3);
  }

  // Draw 3 sets of wooden sleepers
  const trackCenters = [85, 256, 427];
  for (const cx of trackCenters) {
    for (let y = 0; y < 512; y += 36) {
      ctx.fillStyle = '#402B1D';
      ctx.fillRect(cx - 56, y + 6, 112, 16);
      ctx.fillStyle = '#533928';
      ctx.fillRect(cx - 54, y + 8, 108, 4);
    }
    // Dual steel rail stripes (3D rails sit on top for extra relief)
    ctx.fillStyle = '#8A9199';
    ctx.fillRect(cx - 38, 0, 8, 512);
    ctx.fillRect(cx + 30, 0, 8, 512);
  }

  return finalizeTexture(c, maxAniso, 1, 2);
}

function drawVillageDirt(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#9C7E55';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 5500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const d = Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgb(${135 + d},${106 + d},${68 + d})`;
    ctx.fillRect(x, y, 3, 3);
  }

  // Worn cart tracks
  ctx.fillStyle = 'rgba(92, 69, 41, 0.35)';
  ctx.fillRect(50, 0, 80, 512);
  ctx.fillRect(216, 0, 80, 512);
  ctx.fillRect(382, 0, 80, 512);

  // Subtle brick lane edge guides
  ctx.fillStyle = '#C9A86A';
  for (const dx of [171, 341]) {
    for (let y = 16; y < 512; y += 92) {
      ctx.fillRect(dx - 3, y, 6, 40);
    }
  }
  // Grass verge
  ctx.fillStyle = '#4B7230';
  ctx.fillRect(0, 0, 20, 512);
  ctx.fillRect(492, 0, 20, 512);

  return finalizeTexture(c, maxAniso, 1, 2);
}

function drawMountainBridge(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#4E545A';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 64 + Math.floor(Math.random() * 36);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Expansion joints
  ctx.fillStyle = '#33373B';
  for (let y = 0; y < 512; y += 128) {
    ctx.fillRect(0, y, 512, 5);
  }

  // Crisp lane markings
  ctx.fillStyle = '#F7F3EA';
  for (const dx of [171, 341]) {
    for (let y = 20; y < 512; y += 96) {
      ctx.fillRect(dx - 5, y, 10, 52);
    }
  }
  ctx.fillStyle = '#D93829';
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(498, 0, 14, 512);

  return finalizeTexture(c, maxAniso, 1, 2);
}

function drawTruckArtPanel(
  maxAniso: number,
  primary: string,
  secondary: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 512, 256);

  // Outer gold & teal decorative frame
  ctx.strokeStyle = '#F5A623';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 464, 208);

  // Scalloped diamond band across center
  ctx.fillStyle = secondary;
  ctx.fillRect(28, 88, 456, 80);

  for (let x = 44; x < 480; x += 48) {
    // Stylized marigold flower rosette
    ctx.fillStyle = '#F5A623';
    ctx.beginPath();
    ctx.arc(x, 128, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#D93829';
    ctx.beginPath();
    ctx.arc(x, 128, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0D5C3A';
    ctx.beginPath();
    ctx.arc(x, 128, 6, 0, Math.PI * 2);
    ctx.fill();

    // Top & bottom geometric triangles
    ctx.fillStyle = x % 96 === 44 ? '#159A8B' : '#F5A623';
    ctx.beginPath();
    ctx.moveTo(x - 16, 36);
    ctx.lineTo(x + 16, 36);
    ctx.lineTo(x, 76);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x - 16, 220);
    ctx.lineTo(x + 16, 220);
    ctx.lineTo(x, 180);
    ctx.closePath();
    ctx.fill();
  }

  // Urdu decorative crest label
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px serif';
  ctx.textAlign = 'center';
  ctx.fillText('پاکستان ایکسپریس', 256, 66);

  return finalizeTexture(c, maxAniso, 1, 1, false);
}

function drawBrickWall(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9D4C32';
  ctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 12; r++) {
    const off = r % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 10; col++) {
      const t = (r * 13 + col * 7) % 24;
      ctx.fillStyle = `rgb(${155 + t},${76 + Math.floor(t / 2)},${50 + Math.floor(t / 3)})`;
      ctx.fillRect(col * 32 + off + 2, r * 21 + 2, 28, 17);
    }
  }
  return finalizeTexture(c, maxAniso, 1, 1);
}

function drawMustardField(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#538228';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = i % 3 === 0 ? '#E8C52E' : i % 3 === 1 ? '#6A9C32' : '#406B1D';
    ctx.fillRect(x, y, 4, 4);
  }
  return finalizeTexture(c, maxAniso, 4, 4);
}

function drawContactShadow(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(c, maxAniso, 1, 1, false);
}

function drawSnowflake(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.98)');
  g.addColorStop(0.45, 'rgba(240,248,255,0.72)');
  g.addColorStop(1, 'rgba(235,245,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return finalizeTexture(c, maxAniso, 1, 1, false);
}

function drawWarningStripe(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#F7F3EA';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#D93829';
  for (let x = -64; x < 320; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 4, 64);
    ctx.lineTo(x - 28, 64);
    ctx.closePath();
    ctx.fill();
  }
  return finalizeTexture(c, maxAniso, 1, 1, false);
}

function drawCrateWood(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#A8743E';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? '#B78148' : '#966534';
    ctx.fillRect(0, y + 2, 256, 28);
    ctx.fillStyle = '#5E3B1C';
    ctx.fillRect(0, y, 256, 3);
  }
  ctx.strokeStyle = '#6A4221';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 238, 238);
  ctx.beginPath();
  ctx.moveTo(12, 12);
  ctx.lineTo(244, 244);
  ctx.stroke();
  return finalizeTexture(c, maxAniso, 1, 1, false);
}

function drawSignTexture(
  maxAniso: number,
  bg: string,
  border: string,
  urduText: string,
  englishText: string,
  textColor = '#FFFFFF',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 500, 148);
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 48px "Noto Nastaliq Urdu", serif';
  ctx.fillText(urduText, 256, 64);
  ctx.font = 'bold 28px "Barlow Condensed", sans-serif';
  ctx.fillStyle = border;
  ctx.fillText(englishText.toUpperCase(), 256, 122);
  return finalizeTexture(c, maxAniso, 1, 1, false);
}

function drawBannerAd(
  maxAniso: number,
  bgA: string,
  bgB: string,
  border: string,
  kicker: string,
  headline: string,
  urduSub: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, bgA);
  grad.addColorStop(1, bgB);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle diagonal speed stripes
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = -120; x < 640; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 26, 0);
    ctx.lineTo(x - 64, 256);
    ctx.lineTo(x - 90, 256);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = border;
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = border;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px "Barlow Condensed", sans-serif';
  ctx.fillText(kicker.toUpperCase(), 256, 56);

  ctx.fillStyle = '#F7F3EA';
  ctx.font = 'bold 58px "Barlow Condensed", sans-serif';
  ctx.fillText(headline.toUpperCase(), 256, 128);

  ctx.fillStyle = border;
  ctx.font = 'bold 34px "Noto Nastaliq Urdu", serif';
  ctx.fillText(urduSub, 256, 198);

  return finalizeTexture(c, maxAniso, 1, 1, false);
}

function drawHusainLogoFallback(maxAniso: number): THREE.CanvasTexture {
  return drawBannerAd(
    maxAniso,
    '#0E1620',
    '#1D2B3A',
    '#E89E1B',
    'OFFICIAL GAMING CHANNEL',
    'HUSAIN GAMER',
    'حسین گیمر کو سبسکرائب کریں',
  );
}

function drawBuildingFacade(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#EFE7D8';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle plaster variation bands per floor
  for (let row = 0; row < 4; row++) {
    const y0 = row * 128;
    ctx.fillStyle = row % 2 === 0 ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, y0, 256, 128);
    // Floor cornice ledge
    ctx.fillStyle = '#C6B79E';
    ctx.fillRect(0, y0 + 116, 256, 12);
    ctx.fillStyle = '#9D8E78';
    ctx.fillRect(0, y0 + 124, 256, 4);

    // 3 arched/recessed glowing windows per floor
    for (let col = 0; col < 3; col++) {
      const wx = 20 + col * 78;
      const wy = y0 + 26;
      // Outer recessed frame
      ctx.fillStyle = '#B8A68B';
      ctx.fillRect(wx - 4, wy - 4, 58, 78);
      // Reflective glass with warm interior hint
      const g = ctx.createLinearGradient(wx, wy, wx + 50, wy + 70);
      g.addColorStop(0, '#2C4961');
      g.addColorStop(0.55, '#1D3347');
      g.addColorStop(1, row === 3 ? '#5E4627' : '#32526B');
      ctx.fillStyle = g;
      ctx.fillRect(wx, wy, 50, 70);
      // Subtle warm glow pane
      if ((row + col) % 3 === 0) {
        ctx.fillStyle = 'rgba(255, 214, 130, 0.28)';
        ctx.fillRect(wx + 4, wy + 4, 20, 30);
      }
      // Mullion crossbars
      ctx.fillStyle = '#D9CEB8';
      ctx.fillRect(wx + 24, wy, 3, 70);
      ctx.fillRect(wx, wy + 34, 50, 3);
    }
  }
  return finalizeTexture(c, maxAniso, 1, 1);
}

function drawSidewalkTile(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#C4BEB0';
  ctx.fillRect(0, 0, 256, 256);
  const step = 64;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const tint = ((x + y) / step) % 2 === 0 ? 196 : 182;
      ctx.fillStyle = `rgb(${tint},${tint - 5},${tint - 16})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }
  return finalizeTexture(c, maxAniso, 2, 10);
}

function drawCurbStripe(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  for (let x = 0; x < 256; x += 64) {
    ctx.fillStyle = (x / 64) % 2 === 0 ? '#1C2224' : '#F5B82E';
    ctx.fillRect(x, 0, 64, 64);
  }
  return finalizeTexture(c, maxAniso, 12, 1);
}

export function createTextureBundle(maxAniso: number): TextureBundle {
  const roadAsphalt = drawRoadAsphalt(maxAniso);
  const bazaarBrick = drawBazaarBrick(maxAniso);
  const railwayBallast = drawRailwayBallast(maxAniso);
  const villageDirt = drawVillageDirt(maxAniso);
  const mountainBridge = drawMountainBridge(maxAniso);
  const truckArtPanel = drawTruckArtPanel(maxAniso, '#D93829', '#0D5C3A');
  const truckArtGreen = drawTruckArtPanel(maxAniso, '#0D5C3A', '#1E466E');
  const brickWall = drawBrickWall(maxAniso);
  const mustardField = drawMustardField(maxAniso);
  const contactShadow = drawContactShadow(maxAniso);
  const warningStripe = drawWarningStripe(maxAniso);
  const crateWood = drawCrateWood(maxAniso);
  const buildingFacade = drawBuildingFacade(maxAniso);
  const sidewalkTile = drawSidewalkTile(maxAniso);
  const curbStripe = drawCurbStripe(maxAniso);
  const snowflake = drawSnowflake(maxAniso);

  const fallbackLogo = drawHusainLogoFallback(maxAniso);
  const loader = new THREE.TextureLoader();
  let husainLogo: THREE.Texture = fallbackLogo;
  try {
    const loaded = loader.load(
      '/assets/aistudio/file_000000001c1461f68b974c07f9883877_3a011969.png',
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
        tex.needsUpdate = true;
      },
      undefined,
      () => {
        // Keep safe procedural fallback texture on error
        husainLogo.image = fallbackLogo.image;
        husainLogo.needsUpdate = true;
      },
    );
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.anisotropy = Math.min(8, Math.max(1, maxAniso));
    husainLogo = loaded;
  } catch {
    husainLogo = fallbackLogo;
  }

  const banners: Record<string, THREE.CanvasTexture> = {
    husain_gamer: drawBannerAd(
      maxAniso,
      '#0E1620',
      '#7B1E17',
      '#F5A623',
      'PRESENTED BY',
      'HUSAIN GAMING',
      'سبسکرائب کریں • کھیلیں',
    ),
    subscribe: drawBannerAd(
      maxAniso,
      '#7E1912',
      '#0B1D15',
      '#FFD166',
      'OFFICIAL CHANNEL',
      'SUBSCRIBE HUSAIN GAMER',
      'حسین گیمر کو سبسکرائب کریں',
    ),
    rewari: drawBannerAd(
      maxAniso,
      '#0D5C3A',
      '#1A3B28',
      '#F7C948',
      'CHAKWAL SPECIAL',
      'PEHLWAN REWARI',
      'چکوال دی سوغات',
    ),
    lahore_express: drawBannerAd(
      maxAniso,
      '#163A59',
      '#0E1E2E',
      '#F5A623',
      'BAWA JI RUNNER',
      'LAHORE TO CHAKWAL',
      'باوا جی رنر',
    ),
  };

  const signs: Record<string, THREE.CanvasTexture> = {
    lahore_station: drawSignTexture(maxAniso, '#0D5C3A', '#F5A623', 'لاہور ریلوے سٹیشن', 'LAHORE JUNCTION'),
    anarkali: drawSignTexture(maxAniso, '#8C221A', '#F7C948', 'انارکلی بازار', 'ANARKALI BAZAAR'),
    chai: drawSignTexture(maxAniso, '#174233', '#F5A623', 'چائے خانہ', 'CHAI DHABA'),
    biryani: drawSignTexture(maxAniso, '#7E241C', '#F7F3EA', 'لاہوری بریانی', 'LAHORE BIRYANI'),
    pindi: drawSignTexture(maxAniso, '#164569', '#F5A623', 'پنڈی ایکسپریس', 'RAWALPINDI ROAD'),
    rawalpindi_saddar: drawSignTexture(maxAniso, '#1E3C5C', '#F7B733', 'راولپنڈی صدر', 'RAWALPINDI SADDAR'),
    chakwal: drawSignTexture(maxAniso, '#3B5E1E', '#F5A623', 'چکوال ریواڑی', 'CHAKWAL WELCOME'),
    chakwal_bazaar: drawSignTexture(maxAniso, '#6D3E1C', '#F7C948', 'چکوال بازار', 'CHAKWAL BAZAAR'),
    islamabad_margalla: drawSignTexture(maxAniso, '#0F5C46', '#F7F3EA', 'مارگلہ روڈ', 'MARGALLA DRIVE'),
    overhead: drawSignTexture(maxAniso, '#0D5C3A', '#F7F3EA', 'نیچے جھکیں • احتیاط', 'SLIDE UNDER BARRIER'),
    turn_left: drawSignTexture(maxAniso, '#1A4B35', '#F5A623', 'بائیں مڑیں ←', '← TURN LEFT'),
    turn_right: drawSignTexture(maxAniso, '#1A4B35', '#F5A623', '→ دائیں مڑیں', 'TURN RIGHT →'),
    three_way_choice: drawSignTexture(
      maxAniso,
      '#0D4A31',
      '#F5A623',
      '← بائیں  •  ↑ سیدھا  •  دائیں →',
      '← LEFT  |  ↑ STRAIGHT  |  RIGHT →',
    ),
  };

  return {
    roadAsphalt,
    bazaarBrick,
    railwayBallast,
    villageDirt,
    mountainBridge,
    truckArtPanel,
    truckArtGreen,
    brickWall,
    mustardField,
    contactShadow,
    warningStripe,
    crateWood,
    buildingFacade,
    sidewalkTile,
    curbStripe,
    husainLogo,
    snowflake,
    banners,
    signs,
    dispose: () => {
      roadAsphalt.dispose();
      bazaarBrick.dispose();
      railwayBallast.dispose();
      villageDirt.dispose();
      mountainBridge.dispose();
      truckArtPanel.dispose();
      truckArtGreen.dispose();
      brickWall.dispose();
      mustardField.dispose();
      contactShadow.dispose();
      warningStripe.dispose();
      crateWood.dispose();
      buildingFacade.dispose();
      sidewalkTile.dispose();
      curbStripe.dispose();
      husainLogo.dispose();
      snowflake.dispose();
      if (fallbackLogo !== husainLogo) fallbackLogo.dispose();
      Object.values(banners).forEach((t) => t.dispose());
      Object.values(signs).forEach((t) => t.dispose());
    },
  };
}

import * as THREE from 'three';
import { TextureBundle } from './textures';
import { ZoneId } from './types';

export const CHUNK_LENGTH = 44;
export const ROAD_WIDTH = 8.4; // 3 lanes: -2.6, 0, +2.6

export interface EnvironmentChunk {
  zone: ZoneId;
  group: THREE.Group;
  hasTurnArch: boolean;
  turnDirection?: 'left' | 'right' | 'choice';
}

// Module-level shared material cache so chunk recycling never stalls mobile GPUs with duplicate shaders
const SHARED_MAT_CACHE = new Map<string, THREE.MeshStandardMaterial>();
function getSharedMat(
  key: string,
  params: THREE.MeshStandardMaterialParameters,
): THREE.MeshStandardMaterial {
  let mat = SHARED_MAT_CACHE.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial(params);
    mat.userData.shared = true;
    SHARED_MAT_CACHE.set(key, mat);
  }
  return mat;
}

function addTree(parent: THREE.Group, x: number, z: number, scale = 1, tint = '#2F6F2E') {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const trunkMat = getSharedMat('tree_trunk', { color: '#5A3E28', roughness: 0.9 });
  const leafMat = getSharedMat(`tree_leaf_${tint}`, { color: tint, roughness: 0.82 });
  const snowCapMat = getSharedMat('snow_cap', { color: '#F0F6FC', roughness: 0.82 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * scale, 0.3 * scale, 2.2 * scale, 6), trunkMat);
  trunk.position.y = 1.1 * scale;
  const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 * scale, 0), leafMat);
  crown1.position.y = 2.8 * scale;
  crown1.scale.set(1.1, 0.85, 1.1);
  const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0 * scale, 0), leafMat);
  crown2.position.set(0.45 * scale, 3.6 * scale, 0.2 * scale);
  // Light winter snow dusting on tree crown
  const snowCap = new THREE.Mesh(
    new THREE.SphereGeometry(1.18 * scale, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.45),
    snowCapMat,
  );
  snowCap.position.set(0, 3.15 * scale, 0);
  snowCap.scale.set(1.15, 0.55, 1.15);
  g.add(trunk, crown1, crown2, snowCap);
  parent.add(g);
}

function addStreetlight(parent: THREE.Group, x: number, z: number, side: number) {
  const poleMat = getSharedMat('lamp_pole', { color: '#2E3634', roughness: 0.4, metalness: 0.72 });
  const bulbMat = getSharedMat('lamp_bulb', { color: '#FFF4C9', emissive: '#FFCC66', emissiveIntensity: 1.5 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6), poleMat);
  pole.position.set(x, 3.1, z);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), poleMat);
  arm.position.set(x - side * 0.72, 6.1, z);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.26), bulbMat);
  lamp.position.set(x - side * 1.32, 6.02, z);
  parent.add(pole, arm, lamp);
}

function addRoadsideBanner(
  parent: THREE.Group,
  x: number,
  z: number,
  side: number,
  bannerTex: THREE.Texture,
  width = 3.2,
  height = 1.65,
  yBottom = 2.9,
) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = side * -0.22;

  const poleMat = new THREE.MeshStandardMaterial({ color: '#27302C', roughness: 0.4, metalness: 0.65 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#E89E1B', roughness: 0.35, metalness: 0.55 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.48,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const poleH = yBottom + height * 0.55;
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, poleH, 7), poleMat);
  postL.position.set(-width * 0.38, poleH / 2, -0.06);
  const postR = postL.clone();
  postR.position.x = width * 0.38;

  const boardBack = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, height + 0.18, 0.14), frameMat);
  boardBack.position.set(0, yBottom + height / 2, 0);

  const boardFront = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
  boardFront.position.set(0, yBottom + height / 2, 0.08);

  g.add(postL, postR, boardBack, boardFront);
  parent.add(g);
}

/**
 * High-clearance overhead front-facing banner arch placed directly across the running track
 * so the runner and camera clearly see Husain Gamer branding & route banners ahead without
 * obstructing jumps or lane visibility.
 */
function addTrackBannerGantry(
  parent: THREE.Group,
  z: number,
  bannerTex: THREE.Texture,
  logoTex: THREE.Texture,
  pillarColor = '#0D5C3A',
) {
  const g = new THREE.Group();
  g.position.set(0, 0, z);

  const postMat = new THREE.MeshStandardMaterial({ color: pillarColor, roughness: 0.42, metalness: 0.35 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#F5A623', roughness: 0.32, metalness: 0.65 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.4,
    metalness: 0.05,
    emissive: '#1F1B12',
    emissiveIntensity: 0.25,
  });
  const logoMat = new THREE.MeshStandardMaterial({
    map: logoTex,
    roughness: 0.38,
    metalness: 0.08,
  });

  const postX = ROAD_WIDTH / 2 + 0.55;
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.2, 0.42), postMat);
  postL.position.set(-postX, 3.1, 0);
  const postR = postL.clone();
  postR.position.x = postX;

  // Front-facing wide banner spanning cleanly above the running lanes (y bottom = 4.75m)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.5, 1.85, 0.24), trimMat);
  frame.position.set(0, 5.68, 0);
  const bannerFront = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH + 1.1, 1.55), faceMat);
  bannerFront.position.set(0, 5.68, 0.13);

  // Side-pillar front-facing HUSAIN logo crests framing the track
  const logoFrameL = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.42, 0.12), trimMat);
  logoFrameL.position.set(-postX, 3.35, 0.22);
  const logoFaceL = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.24), logoMat);
  logoFaceL.position.set(-postX, 3.35, 0.29);

  const logoFrameR = logoFrameL.clone();
  logoFrameR.position.x = postX;
  const logoFaceR = logoFaceL.clone();
  logoFaceR.position.x = postX;

  // Light snow strip settled along top edge of front-facing banner
  const bannerSnow = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_WIDTH + 1.55, 0.14, 0.3),
    new THREE.MeshStandardMaterial({ color: '#F2F7FC', roughness: 0.8 }),
  );
  bannerSnow.position.set(0, 6.64, 0);

  g.add(postL, postR, frame, bannerFront, logoFrameL, logoFaceL, logoFrameR, logoFaceR, bannerSnow);
  parent.add(g);
}

/**
 * Dispose chunk-local geometries & materials when recycling tiles so long endless runs
 * never leak GPU memory on mobile phones. Shared TextureBundle textures are preserved.
 */
export function disposeChunkGroup(group: THREE.Group): void {
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !seenGeos.has(mesh.geometry)) {
      seenGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m.userData?.shared && !seenMats.has(m)) {
          seenMats.add(m);
          m.dispose();
        }
      }
    }
  });
}

export function buildEnvironmentChunk(
  zone: ZoneId,
  tex: TextureBundle,
  withTurnArch?: 'left' | 'right' | 'choice',
): EnvironmentChunk {
  const group = new THREE.Group();
  const halfLen = CHUNK_LENGTH / 2;
  const isChoiceJunction = withTurnArch === 'choice';

  // Road / Ground surface tailored to each Pakistani zone
  const roadTex =
    zone === 'lahore_station'
      ? tex.railwayBallast
      : zone === 'anarkali_bazaar'
      ? tex.bazaarBrick
      : zone === 'village'
      ? tex.villageDirt
      : zone === 'mountains'
      ? tex.mountainBridge
      : tex.roadAsphalt;

  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness:
      zone === 'lahore_roads' ||
      zone === 'rawalpindi_saddar' ||
      zone === 'islamabad_margalla' ||
      zone === 'mountains'
        ? 0.84
        : 0.92,
    metalness: 0.04,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_LENGTH), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  group.add(road);

  // Shared lightweight snow material reused across all roofs, tracks, platforms & shoulders
  const snowMat = getSharedMat('snow_blanket', { color: '#EEF5FB', roughness: 0.84, metalness: 0.02 });

  // Outer ground expanse blanketed with crisp winter snow so the whole world holds snow
  const groundColor =
    zone === 'village'
      ? '#C6DBB8'
      : zone === 'islamabad_margalla' || zone === 'mountains'
      ? '#CFE0D9'
      : '#DDE7F0';

  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: groundColor,
    roughness: 0.9,
  });
  const leftGround = new THREE.Mesh(new THREE.PlaneGeometry(60, CHUNK_LENGTH), outerGroundMat);
  leftGround.rotation.x = -Math.PI / 2;
  leftGround.position.set(-ROAD_WIDTH / 2 - 30, -0.05, 0);
  const rightGround = leftGround.clone();
  rightGround.position.x = ROAD_WIDTH / 2 + 30;
  group.add(leftGround, rightGround);

  // Crisp light snow drifts along both edges of the running road (keeps center lanes high-contrast!)
  for (const side of [-1, 1]) {
    const edgeDrift = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, CHUNK_LENGTH), snowMat);
    edgeDrift.position.set(side * (ROAD_WIDTH / 2 - 0.15), 0.03, 0);
    group.add(edgeDrift);
  }

  if (zone === 'lahore_station') {
    // Dual steel rails protruding slightly above snowy ballast
    const railMat = new THREE.MeshStandardMaterial({ color: '#AEB6BE', roughness: 0.35, metalness: 0.85 });
    for (const laneX of [-2.6, 0, 2.6]) {
      // Soft snow blanket settled down the center between the rails (tracks hold snow!)
      const trackSnow = new THREE.Mesh(new THREE.PlaneGeometry(1.06, CHUNK_LENGTH), snowMat);
      trackSnow.rotation.x = -Math.PI / 2;
      trackSnow.position.set(laneX, 0.022, 0);
      group.add(trackSnow);
      for (const offset of [-0.62, 0.62]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, CHUNK_LENGTH), railMat);
        rail.position.set(laneX + offset, 0.045, 0);
        group.add(rail);
      }
    }

    // Lahore Junction red-brick platforms + green steel canopy + Mughal arches
    const platformMat = new THREE.MeshStandardMaterial({ color: '#B4ABA0', roughness: 0.86 });
    const brickMat = new THREE.MeshStandardMaterial({ map: tex.brickWall, roughness: 0.88 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#0D5C3A', roughness: 0.55, metalness: 0.25 });
    const signMat = new THREE.MeshStandardMaterial({ map: tex.signs.lahore_station, roughness: 0.45 });

    for (const side of [-1, 1]) {
      const segs = isChoiceJunction
        ? [
            { z: -halfLen + (halfLen - 4.4) / 2, len: halfLen - 4.4 },
            { z: 4.4 + (halfLen - 4.4) / 2, len: halfLen - 4.4 },
          ]
        : [{ z: 0, len: CHUNK_LENGTH }];

      for (const seg of segs) {
        const plat = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.88, seg.len), platformMat);
        plat.position.set(side * (ROAD_WIDTH / 2 + 3.25), 0.44, seg.z);
        plat.receiveShadow = true;
        group.add(plat);

        // Snow layer resting along station platform surface
        const platSnow = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.06, seg.len), snowMat);
        platSnow.position.set(side * (ROAD_WIDTH / 2 + 3.65), 0.9, seg.z);
        group.add(platSnow);

        // Platform yellow safety strip
        const safety = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.9, seg.len),
          new THREE.MeshStandardMaterial({ color: '#F5B82E', roughness: 0.6 }),
        );
        safety.position.set(side * (ROAD_WIDTH / 2 + 0.14), 0.44, seg.z);
        group.add(safety);

        // Red brick Lahore station wall behind platform + snow-topped cornice trim
        const wall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.2, seg.len), brickMat);
        wall.position.set(side * (ROAD_WIDTH / 2 + 8.1), 3.1, seg.z);
        group.add(wall);

        const cornice = new THREE.Mesh(
          new THREE.BoxGeometry(3.55, 0.36, seg.len),
          new THREE.MeshStandardMaterial({ color: '#E8DEC7', roughness: 0.75 }),
        );
        cornice.position.set(side * (ROAD_WIDTH / 2 + 8.0), 6.22, seg.z);
        group.add(cornice);

        const wallSnow = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, seg.len), snowMat);
        wallSnow.position.set(side * (ROAD_WIDTH / 2 + 8.0), 6.46, seg.z);
        group.add(wallSnow);

        // Overhead green canopy + snow blanket on top
        const roof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.26, Math.max(1, seg.len - 0.6)), canopyMat);
        roof.position.set(side * (ROAD_WIDTH / 2 + 3.4), 5.0, seg.z);
        group.add(roof);

        const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.16, Math.max(1, seg.len - 0.4)), snowMat);
        roofSnow.position.set(side * (ROAD_WIDTH / 2 + 3.4), 5.2, seg.z);
        group.add(roofSnow);
      }

      // Cast-iron pillars, warm platform lamps & wooden passenger benches
      const woodMat = new THREE.MeshStandardMaterial({ color: '#6E4625', roughness: 0.85 });
      const lampGlowMat = new THREE.MeshStandardMaterial({ color: '#FFF4C9', emissive: '#FFBE45', emissiveIntensity: 1.6 });
      for (let z = -halfLen + 5; z <= halfLen - 5; z += 11) {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.2, 8), canopyMat);
        pil.position.set(side * (ROAD_WIDTH / 2 + 2.2), 2.9, z);
        group.add(pil);

        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lampGlowMat);
        lamp.position.set(side * (ROAD_WIDTH / 2 + 2.2), 4.68, z);
        group.add(lamp);

        // Passenger waiting bench on platform
        const bench = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 2.3), woodMat);
        bench.position.set(side * (ROAD_WIDTH / 2 + 4.3), 1.1, z);
        group.add(bench);
      }

      // Station Urdu/English hanging sign
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 4.6), signMat);
      sign.position.set(side * (ROAD_WIDTH / 2 + 1.05), 3.95, 0);
      group.add(sign);
    }

    // Overhead railway steel catenary gantry + signal lights spanning the tracks
    const gantryMat = new THREE.MeshStandardMaterial({ color: '#394145', roughness: 0.45, metalness: 0.72 });
    const cPostL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.6, 0.28), gantryMat);
    cPostL.position.set(-ROAD_WIDTH / 2 - 0.35, 3.3, -16);
    const cPostR = cPostL.clone();
    cPostR.position.x = ROAD_WIDTH / 2 + 0.35;
    const cBeam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.2, 0.26, 0.26), gantryMat);
    cBeam.position.set(0, 6.35, -16);
    const cBeamSnow = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.25, 0.12, 0.3), snowMat);
    cBeamSnow.position.set(0, 6.53, -16);
    group.add(cPostL, cPostR, cBeam, cBeamSnow);

    const sigGreen = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#22C55E', emissive: '#16A34A', emissiveIntensity: 1.8 }),
    );
    sigGreen.position.set(-2.6, 6.08, -15.8);
    const sigRed = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#EF4444', emissive: '#DC2626', emissiveIntensity: 1.8 }),
    );
    sigRed.position.set(2.6, 6.08, -15.8);
    group.add(sigGreen, sigRed);
  } else if (zone === 'anarkali_bazaar') {
    const shopPalette = ['#D1583E', '#E3A43B', '#287D6A', '#BA4B39', '#2E5B7D', '#C98A32'];
    const awningColors = ['#0D5C3A', '#D93829', '#F5A623', '#157A6E'];
    const signKeys = ['anarkali', 'chai', 'biryani', 'pindi'];

    for (const side of [-1, 1]) {
      let idx = 0;
      for (let z = -halfLen + 5.5; z < halfLen; z += 11) {
        if (isChoiceJunction && Math.abs(z) < 7.5) {
          idx++;
          continue;
        }
        const w = 8.0;
        const h = 6.2 + ((idx + (side > 0 ? 1 : 0)) % 3) * 1.9;
        const shopMat = new THREE.MeshStandardMaterial({
          map: tex.buildingFacade,
          color: shopPalette[(idx + (side > 0 ? 2 : 0)) % shopPalette.length],
          roughness: 0.72,
        });
        const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, 10.6), shopMat);
        building.position.set(side * (ROAD_WIDTH / 2 + w / 2 + 0.6), h / 2, z);
        building.castShadow = true;
        building.receiveShadow = true;
        group.add(building);

        // Decorative roofline parapet / jharokha balcony lip
        const parapet = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.3, 0.4, 10.8),
          new THREE.MeshStandardMaterial({ color: '#E8D8B9', roughness: 0.78 }),
        );
        parapet.position.set(side * (ROAD_WIDTH / 2 + w / 2 + 0.6), h + 0.15, z);
        const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(w + 0.38, 0.22, 10.88), snowMat);
        roofSnow.position.set(side * (ROAD_WIDTH / 2 + w / 2 + 0.6), h + 0.45, z);
        group.add(parapet, roofSnow);

        const balcony = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, 0.3, 4.2),
          new THREE.MeshStandardMaterial({ color: '#D9C39E', roughness: 0.75 }),
        );
        balcony.position.set(side * (ROAD_WIDTH / 2 + 0.72), 4.65, z);
        group.add(balcony);

        // Awning overhang with winter snow dusting
        const awningMat = new THREE.MeshStandardMaterial({
          color: awningColors[(idx + (side > 0 ? 1 : 0)) % awningColors.length],
          roughness: 0.85,
        });
        const awning = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 9.6), awningMat);
        awning.position.set(side * (ROAD_WIDTH / 2 + 0.9), 2.85, z);
        awning.rotation.z = side * 0.22;
        const awningSnow = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.08, 9.62), snowMat);
        awningSnow.position.set(side * (ROAD_WIDTH / 2 + 0.9), 2.96, z);
        awningSnow.rotation.z = side * 0.22;
        group.add(awning, awningSnow);

        // Urdu shop signboard
        const sKey = signKeys[(idx + (side > 0 ? 2 : 0)) % signKeys.length];
        const signMat = new THREE.MeshStandardMaterial({ map: tex.signs[sKey], roughness: 0.42 });
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.3, 5.2), signMat);
        sign.position.set(side * (ROAD_WIDTH / 2 + 0.55), 3.9, z);
        group.add(sign);

        // Glowing bazaar lantern under awning
        const lantern = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 8, 8),
          new THREE.MeshStandardMaterial({ color: '#FFE08A', emissive: '#FFA024', emissiveIntensity: 1.8 }),
        );
        lantern.position.set(side * (ROAD_WIDTH / 2 + 0.4), 2.45, z);
        group.add(lantern);

        idx++;
      }
    }

    // Overhead colorful bunting flags across Anarkali lane
    const buntingColors = ['#F5A623', '#D93829', '#16985E', '#FFFFFF'];
    for (let z = -halfLen + 7; z <= halfLen - 7; z += 15) {
      const rope = new THREE.Mesh(
        new THREE.BoxGeometry(ROAD_WIDTH + 1.5, 0.06, 0.06),
        new THREE.MeshStandardMaterial({ color: '#2B2420' }),
      );
      rope.position.set(0, 5.2, z);
      group.add(rope);
      for (let i = -3; i <= 3; i++) {
        const flag = new THREE.Mesh(
          new THREE.ConeGeometry(0.28, 0.52, 3),
          new THREE.MeshStandardMaterial({ color: buntingColors[Math.abs(i) % buntingColors.length] }),
        );
        flag.rotation.x = Math.PI;
        flag.position.set(i * 1.15, 4.92, z);
        group.add(flag);
      }
    }
  } else if (zone === 'lahore_roads') {
    const sidewalkMat = new THREE.MeshStandardMaterial({ map: tex.sidewalkTile, roughness: 0.88 });
    const curbMat = new THREE.MeshStandardMaterial({ map: tex.curbStripe, roughness: 0.7 });
    const plazaColors = ['#EFE7DA', '#DDD5C7', '#CFD8DE', '#F0E3CC'];

    for (const side of [-1, 1]) {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, CHUNK_LENGTH), sidewalkMat);
      walk.position.set(side * (ROAD_WIDTH / 2 + 1.6), 0.14, 0);
      walk.receiveShadow = true;
      group.add(walk);

      // Authentic black-and-yellow Pakistani road curb border
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, CHUNK_LENGTH), curbMat);
      curb.position.set(side * (ROAD_WIDTH / 2 + 0.12), 0.16, 0);
      group.add(curb);

      // Streetlights & trees
      for (let z = -halfLen + 6; z <= halfLen - 6; z += 16) {
        addStreetlight(group, side * (ROAD_WIDTH / 2 + 0.65), z, side);
        addTree(group, side * (ROAD_WIDTH / 2 + 2.3), z + 8, 0.9, '#2F7A32');
      }

      // Multi-story commercial plazas with detailed glowing window facades
      for (let z = -halfLen + 7; z < halfLen; z += 15) {
        if (isChoiceJunction && Math.abs(z) < 8.5) continue;
        const h = 10 + ((Math.abs(Math.floor(z)) + (side > 0 ? 3 : 0)) % 4) * 3.5;
        const bMat = new THREE.MeshStandardMaterial({
          map: tex.buildingFacade,
          color: plazaColors[Math.abs(Math.floor(z + side)) % plazaColors.length],
          roughness: 0.66,
          metalness: 0.12,
        });
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(9.5, h, 13.5), bMat);
        bldg.position.set(side * (ROAD_WIDTH / 2 + 8.6), h / 2, z);
        group.add(bldg);

        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(9.9, 0.45, 13.9),
          new THREE.MeshStandardMaterial({ color: '#394652', roughness: 0.5, metalness: 0.4 }),
        );
        cap.position.set(side * (ROAD_WIDTH / 2 + 8.6), h + 0.2, z);
        const capSnow = new THREE.Mesh(new THREE.BoxGeometry(9.95, 0.26, 13.95), snowMat);
        capSnow.position.set(side * (ROAD_WIDTH / 2 + 8.6), h + 0.54, z);
        group.add(cap, capSnow);
      }

      // Distant city skyline silhouettes for atmospheric depth
      const skyTower = new THREE.Mesh(
        new THREE.BoxGeometry(8, 28, 12),
        new THREE.MeshStandardMaterial({ color: '#6E8294', roughness: 0.9 }),
      );
      skyTower.position.set(side * (ROAD_WIDTH / 2 + 26), 14, -6);
      group.add(skyTower);
    }

    // Lahore highway overhead sign
    const sMat = new THREE.MeshStandardMaterial({ map: tex.signs.pindi, roughness: 0.45 });
    const gantryPoleMat = new THREE.MeshStandardMaterial({ color: '#454C52', metalness: 0.7, roughness: 0.4 });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 6.4, 8), gantryPoleMat);
    postL.position.set(-ROAD_WIDTH / 2 - 0.6, 3.2, 0);
    const postR = postL.clone();
    postR.position.x = ROAD_WIDTH / 2 + 0.6;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.4, 1.25, 0.25), sMat);
    beam.position.set(0, 6.0, 0);
    group.add(postL, postR, beam);
  } else if (zone === 'village') {
    const mudMat = new THREE.MeshStandardMaterial({ color: '#C69F71', roughness: 0.94 });
    const thatchMat = new THREE.MeshStandardMaterial({ color: '#9E7442', roughness: 0.95 });
    const canalMat = new THREE.MeshStandardMaterial({
      color: '#2B8FB3',
      roughness: 0.18,
      metalness: 0.25,
    });
    const bankMat = new THREE.MeshStandardMaterial({ color: '#7D6843', roughness: 0.94 });

    // Shimmering water canal on left side of village lane
    const canal = new THREE.Mesh(new THREE.PlaneGeometry(5.5, CHUNK_LENGTH), canalMat);
    canal.rotation.x = -Math.PI / 2;
    canal.position.set(-ROAD_WIDTH / 2 - 4.2, -0.02, 0);
    group.add(canal);

    const bank = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.36, CHUNK_LENGTH), bankMat);
    bank.position.set(-ROAD_WIDTH / 2 - 0.95, 0.18, 0);
    group.add(bank);

    // Wooden farm fence along right edge + roadside utility poles
    const fenceMat = new THREE.MeshStandardMaterial({ color: '#6E4C2E', roughness: 0.9 });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, CHUNK_LENGTH), fenceMat);
    rail.position.set(ROAD_WIDTH / 2 + 1.05, 0.95, 0);
    group.add(rail);
    for (let z = -halfLen + 4; z <= halfLen - 4; z += 6) {
      const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.14), fenceMat);
      fPost.position.set(ROAD_WIDTH / 2 + 1.05, 0.58, z);
      group.add(fPost);
    }

    // Utility poles with crossbars along village road
    for (let z = -halfLen + 11; z <= halfLen - 11; z += 22) {
      const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.4, 7), fenceMat);
      uPole.position.set(ROAD_WIDTH / 2 + 2.4, 3.2, z);
      const uArm = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.1, 0.1), fenceMat);
      uArm.position.set(ROAD_WIDTH / 2 + 2.4, 6.0, z);
      group.add(uPole, uArm);
    }

    // Traditional village courtyard houses & swaying green mango trees
    for (let z = -halfLen + 8; z < halfLen; z += 18) {
      addTree(group, -ROAD_WIDTH / 2 - 8.2, z + 3, 1.15, '#3E7A2A');
      addTree(group, ROAD_WIDTH / 2 + 3.2, z - 4, 1.1, '#2E6B24');

      const house = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 8.8), mudMat);
      house.position.set(ROAD_WIDTH / 2 + 9.2, 1.8, z);
      house.castShadow = true;
      group.add(house);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 9.2), thatchMat);
      roof.position.set(ROAD_WIDTH / 2 + 9.2, 3.78, z);
      const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(7.28, 0.2, 9.28), snowMat);
      roofSnow.position.set(ROAD_WIDTH / 2 + 9.2, 4.08, z);
      group.add(roof, roofSnow);

      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 1.85, 1.2),
        new THREE.MeshStandardMaterial({ color: '#5D3C20', roughness: 0.9 }),
      );
      door.position.set(ROAD_WIDTH / 2 + 5.75, 0.92, z);
      group.add(door);
    }

    // Chakwal welcome banner at edge
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 1.15, 0.18),
      new THREE.MeshStandardMaterial({ map: tex.signs.chakwal, roughness: 0.45 }),
    );
    sign.position.set(ROAD_WIDTH / 2 + 2.8, 3.2, 0);
    sign.rotation.y = -Math.PI / 6;
    group.add(sign);
  } else if (zone === 'rawalpindi_saddar') {
    // Rawalpindi Saddar: bustling dusk market avenue with metro-style pillars & glowing shops
    const curbMat = new THREE.MeshStandardMaterial({ map: tex.curbStripe, roughness: 0.72 });
    const metroMat = new THREE.MeshStandardMaterial({ color: '#46525C', roughness: 0.55, metalness: 0.35 });
    const awningCols = ['#D93829', '#167D7F', '#E89E1B', '#1C4E80'];
    const shopCols = ['#E8C9A1', '#D4A57E', '#C4D2DE', '#EAD6B7'];

    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, CHUNK_LENGTH), curbMat);
      curb.position.set(side * (ROAD_WIDTH / 2 + 0.14), 0.17, 0);
      group.add(curb);

      const walk = new THREE.Mesh(
        new THREE.BoxGeometry(3.0, 0.26, CHUNK_LENGTH),
        new THREE.MeshStandardMaterial({ map: tex.sidewalkTile, roughness: 0.88 }),
      );
      walk.position.set(side * (ROAD_WIDTH / 2 + 1.65), 0.13, 0);
      group.add(walk);

      let idx = 0;
      for (let z = -halfLen + 6; z < halfLen; z += 11) {
        if (isChoiceJunction && Math.abs(z) < 7.5) {
          idx++;
          continue;
        }
        addStreetlight(group, side * (ROAD_WIDTH / 2 + 0.65), z, side);
        const h = 7.5 + ((idx + (side > 0 ? 1 : 0)) % 3) * 2.5;
        const shopMat = new THREE.MeshStandardMaterial({
          map: tex.buildingFacade,
          color: shopCols[(idx + (side > 0 ? 1 : 0)) % shopCols.length],
          roughness: 0.72,
        });
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(8.5, h, 10.2), shopMat);
        bldg.position.set(side * (ROAD_WIDTH / 2 + 7.5), h / 2, z);
        group.add(bldg);

        const awning = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 0.18, 9.2),
          new THREE.MeshStandardMaterial({ color: awningCols[(idx + (side > 0 ? 2 : 0)) % awningCols.length] }),
        );
        awning.position.set(side * (ROAD_WIDTH / 2 + 2.2), 3.1, z);
        awning.rotation.z = side * 0.18;
        group.add(awning);

        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 1.25, 4.8),
          new THREE.MeshStandardMaterial({ map: idx % 2 === 0 ? tex.signs.rawalpindi_saddar : tex.signs.pindi }),
        );
        sign.position.set(side * (ROAD_WIDTH / 2 + 3.0), 4.2, z);
        group.add(sign);
        idx++;
      }

      // Elevated Metrobus corridor piers flanking outer edge
      for (let z = -halfLen + 11; z <= halfLen - 11; z += 22) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 7.6, 8), metroMat);
        pier.position.set(side * (ROAD_WIDTH / 2 + 12.8), 3.8, z);
        group.add(pier);
      }
      const viaduct = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, CHUNK_LENGTH), metroMat);
      viaduct.position.set(side * (ROAD_WIDTH / 2 + 12.8), 7.9, 0);
      const vSnow = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.16, CHUNK_LENGTH), snowMat);
      vSnow.position.set(side * (ROAD_WIDTH / 2 + 12.8), 8.48, 0);
      group.add(viaduct, vSnow);
    }
  } else if (zone === 'chakwal_bazaar') {
    // Chakwal Bazaar: warm Salt-Range sandstone town with Pehlwan Rewari shops & snowy ochre hills
    const sandCols = ['#DFBC8E', '#CFA272', '#E5C9A2', '#C99667'];
    const hillMat = new THREE.MeshStandardMaterial({ color: '#A58057', roughness: 0.94 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#6E4625', roughness: 0.85 });

    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.22, CHUNK_LENGTH),
        new THREE.MeshStandardMaterial({ color: '#D4DEE8', roughness: 0.9 }),
      );
      shoulder.position.set(side * (ROAD_WIDTH / 2 + 1.3), 0.11, 0);
      group.add(shoulder);

      let idx = 0;
      for (let z = -halfLen + 6; z < halfLen; z += 11.5) {
        if (isChoiceJunction && Math.abs(z) < 7.5) {
          idx++;
          continue;
        }
        const h = 5.4 + ((idx + (side > 0 ? 1 : 0)) % 3) * 1.4;
        const bMat = new THREE.MeshStandardMaterial({
          map: tex.buildingFacade,
          color: sandCols[(idx + (side > 0 ? 2 : 0)) % sandCols.length],
          roughness: 0.8,
        });
        const house = new THREE.Mesh(new THREE.BoxGeometry(7.2, h, 10.2), bMat);
        house.position.set(side * (ROAD_WIDTH / 2 + 6.4), h / 2, z);
        const hSnow = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.2, 10.3), snowMat);
        hSnow.position.set(side * (ROAD_WIDTH / 2 + 6.4), h + 0.1, z);
        group.add(house, hSnow);

        // Carved wooden balcony & shop ledge
        const balcony = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 4.6), trimMat);
        balcony.position.set(side * (ROAD_WIDTH / 2 + 2.4), 3.6, z);
        group.add(balcony);

        const sTex = idx % 2 === 0 ? tex.signs.chakwal_bazaar : tex.signs.chakwal;
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 1.25, 4.8),
          new THREE.MeshStandardMaterial({ map: sTex }),
        );
        sign.position.set(side * (ROAD_WIDTH / 2 + 2.75), 4.4, z);
        group.add(sign);

        addTree(group, side * (ROAD_WIDTH / 2 + 1.65), z + 5.5, 0.92, '#447A2F');
        idx++;
      }

      // Rolling snow-dusted Salt-Range hills framing the horizon
      for (let i = 0; i < 2; i++) {
        const hh = 13 + i * 4;
        const hill = new THREE.Mesh(new THREE.ConeGeometry(15, hh, 7), hillMat);
        hill.position.set(side * (ROAD_WIDTH / 2 + 22), 5 + i * 2, -halfLen + 12 + i * 22);
        const hCap = new THREE.Mesh(new THREE.ConeGeometry(6.8, hh * 0.36, 7), snowMat);
        hCap.position.set(side * (ROAD_WIDTH / 2 + 22), 5 + i * 2 + hh * 0.32, -halfLen + 12 + i * 22);
        group.add(hill, hCap);
      }
    }
  } else if (zone === 'islamabad_margalla') {
    // Islamabad Margalla Drive: crisp green tree-lined boulevard beneath snow-dusted Margalla Hills
    const curbMat = new THREE.MeshStandardMaterial({ map: tex.curbStripe, roughness: 0.7 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#F1EFEA', roughness: 0.65 });
    const hillMat = new THREE.MeshStandardMaterial({ color: '#2F6644', roughness: 0.9 });
    const ridgeMat = new THREE.MeshStandardMaterial({ color: '#234F35', roughness: 0.92 });
    const plazaMat = new THREE.MeshStandardMaterial({
      map: tex.buildingFacade,
      color: '#EAF0F2',
      roughness: 0.62,
      metalness: 0.12,
    });

    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, CHUNK_LENGTH), curbMat);
      curb.position.set(side * (ROAD_WIDTH / 2 + 0.12), 0.15, 0);
      group.add(curb);

      const lawn = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 0.24, CHUNK_LENGTH),
        new THREE.MeshStandardMaterial({ color: '#CBDCD1', roughness: 0.9 }),
      );
      lawn.position.set(side * (ROAD_WIDTH / 2 + 2.9), 0.12, 0);
      group.add(lawn);

      // Modern Islamabad geometric lamp arches & lush snow-dusted Margalla pines
      for (let z = -halfLen + 7; z <= halfLen - 7; z += 14) {
        addStreetlight(group, side * (ROAD_WIDTH / 2 + 0.7), z, side);
        addTree(group, side * (ROAD_WIDTH / 2 + 3.4), z + 6.5, 1.15, '#256B38');
        addTree(group, side * (ROAD_WIDTH / 2 + 5.1), z, 0.95, '#357D3F');
      }

      // Clean white modern diplomatic/sector buildings spaced apart
      if (!isChoiceJunction) {
        const hall = new THREE.Mesh(new THREE.BoxGeometry(8.5, 9.5, 14), plazaMat);
        hall.position.set(side * (ROAD_WIDTH / 2 + 12.2), 4.75, 0);
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.45, 14.8), whiteMat);
        canopy.position.set(side * (ROAD_WIDTH / 2 + 12.2), 9.6, 0);
        const cSnow = new THREE.Mesh(new THREE.BoxGeometry(9.28, 0.22, 14.88), snowMat);
        cSnow.position.set(side * (ROAD_WIDTH / 2 + 12.2), 9.93, 0);
        group.add(hall, canopy, cSnow);
      }

      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 1.25, 4.8),
        new THREE.MeshStandardMaterial({ map: tex.signs.islamabad_margalla }),
      );
      sign.position.set(side * (ROAD_WIDTH / 2 + 1.8), 3.6, -12);
      group.add(sign);

      // Soaring snow-capped Margalla Hills backdrop
      for (let i = 0; i < 2; i++) {
        const h = 18 + (i % 2) * 8;
        const hill = new THREE.Mesh(new THREE.ConeGeometry(16, h, 7), i === 0 ? hillMat : ridgeMat);
        hill.position.set(side * (ROAD_WIDTH / 2 + 25), h / 2 - 2, -halfLen + 10 + i * 22);
        const hCap = new THREE.Mesh(new THREE.ConeGeometry(7.2, h * 0.34, 7), snowMat);
        hCap.position.set(side * (ROAD_WIDTH / 2 + 25), h * 0.83 - 2, -halfLen + 10 + i * 22);
        group.add(hill, hCap);
      }
    }
  } else {
    // Northern Mountain & Countryside Roads (elevated concrete bridge + peaks!)
    const railMat = new THREE.MeshStandardMaterial({ color: '#D8D4C9', roughness: 0.72 });
    const rockMat = new THREE.MeshStandardMaterial({ color: '#616A63', roughness: 0.9 });
    const pineMat = '#215435';

    for (const side of [-1, 1]) {
      const guardrail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, CHUNK_LENGTH), railMat);
      guardrail.position.set(side * (ROAD_WIDTH / 2 + 0.21), 0.52, 0);
      group.add(guardrail);

      for (let z = -halfLen + 8; z <= halfLen - 8; z += 14) {
        addTree(group, side * (ROAD_WIDTH / 2 + 3.4), z, 1.2, pineMat);
      }

      // Dramatic layered Karakoram-style hills & snow-capped peaks
      for (let i = 0; i < 2; i++) {
        const z = -halfLen + 12 + i * 22;
        const height = 19 + ((i + (side > 0 ? 1 : 0)) % 2) * 11;
        const peak = new THREE.Mesh(new THREE.ConeGeometry(13.5, height, 6), rockMat);
        peak.position.set(side * (ROAD_WIDTH / 2 + 19.5), height / 2 - 2.0, z);
        peak.rotation.y = i * 1.1;
        group.add(peak);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(5.6, height * 0.38, 6), snowMat);
        cap.position.set(side * (ROAD_WIDTH / 2 + 19.5), height * 0.8 - 2.0, z);
        cap.rotation.y = i * 1.1;
        group.add(cap);
      }

      // Steel cable suspension bridge tower flanking mountain highway
      const towerMat = new THREE.MeshStandardMaterial({ color: '#45515A', roughness: 0.42, metalness: 0.68 });
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.65, 11.5, 0.95), towerMat);
      tower.position.set(side * (ROAD_WIDTH / 2 + 0.5), 5.75, 0);
      group.add(tower);
    }

    const crossArch = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + 1.6, 0.65, 0.72),
      new THREE.MeshStandardMaterial({ color: '#39454E', roughness: 0.45, metalness: 0.7 }),
    );
    crossArch.position.set(0, 10.6, 0);
    const crossSnow = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.66, 0.18, 0.78), snowMat);
    crossSnow.position.set(0, 11.02, 0);
    group.add(crossArch, crossSnow);
  }

  // Optional 3-Way Street Choice Intersection (Left Street / Straight Forward / Right Street)
  if (withTurnArch) {
    // Open visible cross-streets branching cleanly left & right so player feels real route choice
    const branchRoadMat = getSharedMat('cross_street_road', { color: '#3B4046', roughness: 0.88, metalness: 0.04 });
    const branchCurbMat = getSharedMat('cross_street_curb', { color: '#E8B73A', roughness: 0.68 });
    const branchWidth = 8.0;
    const branchLen = 28;
    for (const side of [-1, 1]) {
      const branch = new THREE.Mesh(
        new THREE.PlaneGeometry(branchLen, branchWidth),
        branchRoadMat,
      );
      branch.rotation.x = -Math.PI / 2;
      branch.position.set(side * (ROAD_WIDTH / 2 + branchLen / 2 - 0.15), 0.025, 0);
      group.add(branch);

      // Matching snow-trimmed curbs on front and back edges of each cross-street
      for (const zEdge of [-branchWidth / 2 - 0.18, branchWidth / 2 + 0.18]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(branchLen, 0.18, 0.36), branchCurbMat);
        curb.position.set(side * (ROAD_WIDTH / 2 + branchLen / 2), 0.09, zEdge);
        const curbSnow = new THREE.Mesh(new THREE.BoxGeometry(branchLen, 0.08, 0.4), snowMat);
        curbSnow.position.set(side * (ROAD_WIDTH / 2 + branchLen / 2), 0.21, zEdge);
        group.add(curb, curbSnow);
      }

      addStreetlight(group, side * (ROAD_WIDTH / 2 + 7.5), -branchWidth / 2 - 0.6, side);
      addStreetlight(group, side * (ROAD_WIDTH / 2 + 16.5), branchWidth / 2 + 0.6, side);
    }

    const archMat = new THREE.MeshStandardMaterial({ color: '#0D5C3A', roughness: 0.42, metalness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#F5A623', roughness: 0.3, metalness: 0.72 });
    const turnSignTex =
      withTurnArch === 'left'
        ? tex.signs.turn_left
        : withTurnArch === 'right'
        ? tex.signs.turn_right
        : tex.signs.three_way_choice;
    const signMat = new THREE.MeshStandardMaterial({
      map: turnSignTex,
      emissive: '#173A2B',
      emissiveIntensity: 0.38,
    });

    const leftCol = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.5, 0.6), archMat);
    leftCol.position.set(-ROAD_WIDTH / 2 - 0.25, 2.75, -branchWidth / 2 - 0.2);
    const rightCol = leftCol.clone();
    rightCol.position.x = ROAD_WIDTH / 2 + 0.25;
    const board = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.0, 1.5, 0.3), signMat);
    board.position.set(0, 5.05, -branchWidth / 2 - 0.2);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.3, 0.22, 0.4), goldMat);
    trim.position.set(0, 5.88, -branchWidth / 2 - 0.2);
    const trimSnow = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.35, 0.14, 0.44), snowMat);
    trimSnow.position.set(0, 6.06, -branchWidth / 2 - 0.2);
    group.add(leftCol, rightCol, board, trim, trimSnow);
  }

  // Front-facing overhead track banner right in front of the running lane
  // (placed cleanly above jump clearance on chunks without a turn arch)
  if (!withTurnArch) {
    const frontBannerTex =
      zone === 'lahore_station'
        ? tex.banners.subscribe
        : zone === 'chakwal_bazaar' || zone === 'village'
        ? tex.banners.rewari
        : zone === 'rawalpindi_saddar' || zone === 'islamabad_margalla'
        ? tex.banners.husain_gamer
        : tex.banners.lahore_express;
    const pillarCol =
      zone === 'anarkali_bazaar' || zone === 'rawalpindi_saddar'
        ? '#7A1F17'
        : zone === 'lahore_roads' || zone === 'mountains'
        ? '#1A3A56'
        : '#0D5C3A';
    addTrackBannerGantry(group, -14, frontBannerTex, tex.husainLogo, pillarCol);
  }

  // Roadside branded game banner advertisements featuring HUSAIN logo & Pakistani themes
  // Placed cleanly outside the 3 running lanes so sightline & collision stay unobstructed
  const bannerY = zone === 'lahore_station' ? 1.55 : zone === 'anarkali_bazaar' ? 3.25 : 2.35;
  const bannerX =
    ROAD_WIDTH / 2 +
    (zone === 'lahore_station' ? 2.15 : zone === 'anarkali_bazaar' ? 0.52 : 2.55);
  const logoSize = zone === 'anarkali_bazaar' ? 1.85 : 2.25;
  addRoadsideBanner(group, -bannerX, -11, -1, tex.husainLogo, logoSize, logoSize, bannerY);
  const altBanner =
    zone === 'village' || zone === 'chakwal_bazaar'
      ? tex.banners.rewari
      : zone === 'lahore_roads' || zone === 'mountains' || zone === 'islamabad_margalla'
      ? tex.banners.lahore_express
      : tex.banners.subscribe;
  addRoadsideBanner(
    group,
    bannerX,
    11,
    1,
    altBanner,
    zone === 'anarkali_bazaar' ? 3.1 : 3.6,
    zone === 'anarkali_bazaar' ? 1.55 : 1.8,
    bannerY + 0.15,
  );

  return {
    zone,
    group,
    hasTurnArch: Boolean(withTurnArch),
    turnDirection: withTurnArch,
  };
}

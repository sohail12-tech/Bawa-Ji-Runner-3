import * as THREE from 'three';
import { TextureBundle } from './textures';
import { PowerUpType } from './types';

export type ObstacleKind =
  | 'bus'
  | 'rickshaw'
  | 'truck'
  | 'motorcycle'
  | 'car'
  | 'train'
  | 'barrier'
  | 'crates'
  | 'construction'
  | 'overhead';

export type AvoidAction = 'lane' | 'jump' | 'slide';

export interface ObstacleInstance {
  kind: ObstacleKind;
  avoidAction: AvoidAction;
  isVehicle: boolean;
  isMoving: boolean;
  moveSpeed: number;
  mesh: THREE.Group;
  lane: number; // -1, 0, 1
  width: number;
  height: number;
  length: number;
  bottomClearance: number; // > 0 for overhead slide obstacles
  wheels: THREE.Object3D[];
  warned: boolean;
  passed: boolean;
  nearMissed: boolean;
  active: boolean;
}

function makeWheel(radius: number, width: number, tireMat: THREE.Material, rimMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 12), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 10), rimMat);
  rim.rotation.z = Math.PI / 2;
  g.add(tire, rim);
  return g;
}

export function buildObstacleMesh(
  kind: ObstacleKind,
  tex: TextureBundle,
): { mesh: THREE.Group; wheels: THREE.Object3D[]; width: number; height: number; length: number; bottomClearance: number; avoidAction: AvoidAction; isVehicle: boolean; isMoving: boolean } {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const tireMat = new THREE.MeshStandardMaterial({ color: '#1C1E21', roughness: 0.88, metalness: 0.06 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#C8CFD6', roughness: 0.3, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#1F3A4D', roughness: 0.14, metalness: 0.65 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#FFF6CE', emissive: '#FFE08A', emissiveIntensity: 1.4, roughness: 0.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#E0342A', emissive: '#B81C13', emissiveIntensity: 1.1, roughness: 0.3 });

  if (kind === 'bus') {
    const bodyMat = new THREE.MeshStandardMaterial({ map: tex.truckArtPanel, roughness: 0.45, metalness: 0.18 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#F5A623', roughness: 0.32, metalness: 0.58 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#0D5C3A', roughness: 0.5, metalness: 0.2 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.25, 6.2), bodyMat);
    chassis.position.y = 1.62;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    // Ornate roof luggage crown (iconic Pakistani bus silhouette)
    const crown = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.38, 5.9), roofMat);
    crown.position.y = 2.92;
    crown.castShadow = true;
    group.add(crown);

    const forehead = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.52, 0.35), trimMat);
    forehead.position.set(0, 3.05, 2.98);
    group.add(forehead);

    // Front & back windshields
    const wsFront = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.88, 0.08), glassMat);
    wsFront.position.set(0, 2.02, 3.08);
    const wsBack = wsFront.clone();
    wsBack.position.z = -3.08;
    group.add(wsFront, wsBack);

    // Bumpers & headlights
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.3, 0.24), rimMat);
    bumper.position.set(0, 0.55, 3.16);
    group.add(bumper);
    const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.1), headMat);
    hl1.position.set(-0.72, 0.92, 3.12);
    const hl2 = hl1.clone();
    hl2.position.x = 0.72;
    group.add(hl1, hl2);

    const tl1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.1), tailMat);
    tl1.position.set(-0.72, 0.92, -3.12);
    const tl2 = tl1.clone();
    tl2.position.x = 0.72;
    group.add(tl1, tl2);

    // Recessed side passenger window bands + chrome roof rack rails + license plate
    const sideWinL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 5.15), glassMat);
    sideWinL.position.set(-1.05, 2.02, 0);
    const sideWinR = sideWinL.clone();
    sideWinR.position.x = 1.05;
    group.add(sideWinL, sideWinR);

    const railGeo = new THREE.CylinderGeometry(0.032, 0.032, 5.5, 6);
    const railL = new THREE.Mesh(railGeo, rimMat);
    railL.rotation.x = Math.PI / 2;
    railL.position.set(-0.98, 3.22, -0.05);
    const railR = railL.clone();
    railR.position.x = 0.98;
    group.add(railL, railR);

    const grill = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.42, 0.08), rimMat);
    grill.position.set(0, 0.95, 3.12);
    group.add(grill);

    for (const [wx, wz] of [[-1.02, 1.9], [1.02, 1.9], [-1.02, -1.9], [1.02, -1.9]]) {
      const w = makeWheel(0.46, 0.3, tireMat, rimMat);
      w.position.set(wx, 0.46, wz);
      group.add(w);
      wheels.push(w);
    }

    return { mesh: group, wheels, width: 2.0, height: 3.15, length: 6.1, bottomClearance: 0, avoidAction: 'lane', isVehicle: true, isMoving: false };
  }

  if (kind === 'truck') {
    const cabMat = new THREE.MeshStandardMaterial({ map: tex.truckArtGreen, roughness: 0.42, metalness: 0.22 });
    const cargoMat = new THREE.MeshStandardMaterial({ map: tex.truckArtPanel, roughness: 0.55, metalness: 0.14 });
    const tarpMat = new THREE.MeshStandardMaterial({ color: '#1E5B70', roughness: 0.85, metalness: 0.04 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#E2E7EC', roughness: 0.2, metalness: 0.9 });

    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.85, 4.35), cargoMat);
    bed.position.set(0, 1.78, -0.95);
    bed.castShadow = true;
    group.add(bed);

    const tarp = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 4.3, 12, 1, false, 0, Math.PI), tarpMat);
    tarp.rotation.z = Math.PI / 2;
    tarp.rotation.y = Math.PI / 2;
    tarp.scale.set(1, 0.55, 1);
    tarp.position.set(0, 2.7, -0.95);
    group.add(tarp);

    // Classic Bedford front cab + wooden ornate taj (crown)
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.65, 1.65), cabMat);
    cab.position.set(0, 1.55, 2.02);
    cab.castShadow = true;
    group.add(cab);

    const taj = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.62, 0.5), cabMat);
    taj.position.set(0, 2.66, 2.45);
    group.add(taj);

    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.66, 0.08), glassMat);
    ws.position.set(0, 1.88, 2.86);
    group.add(ws);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 0.26), chromeMat);
    bumper.position.set(0, 0.56, 2.94);
    group.add(bumper);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.1), headMat);
    hlL.position.set(-0.68, 0.92, 2.88);
    const hlR = hlL.clone();
    hlR.position.x = 0.68;
    group.add(hlL, hlR);

    for (const [wx, wz] of [[-0.98, 1.95], [0.98, 1.95], [-0.98, -0.7], [0.98, -0.7], [-0.98, -2.0], [0.98, -2.0]]) {
      const w = makeWheel(0.46, 0.3, tireMat, rimMat);
      w.position.set(wx, 0.46, wz);
      group.add(w);
      wheels.push(w);
    }

    return { mesh: group, wheels, width: 2.0, height: 3.15, length: 5.9, bottomClearance: 0, avoidAction: 'lane', isVehicle: true, isMoving: false };
  }

  if (kind === 'rickshaw') {
    const greenMat = new THREE.MeshStandardMaterial({ color: '#0E7B43', roughness: 0.38, metalness: 0.24 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#F5B82E', roughness: 0.42, metalness: 0.18 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#1E2421', roughness: 0.85, metalness: 0.05 });

    // Lower body
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.72, 2.45), greenMat);
    base.position.set(0, 0.64, -0.1);
    base.castShadow = true;
    group.add(base);

    // Front yellow nose cowl
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.95, 0.75), yellowMat);
    nose.position.set(0, 0.88, 1.05);
    nose.castShadow = true;
    group.add(nose);

    // Windshield frame
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.56, 0.08), glassMat);
    ws.position.set(0, 1.5, 0.82);
    ws.rotation.x = -0.16;
    group.add(ws);

    // Roof canopy
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 2.2), roofMat);
    roof.position.set(0, 1.88, -0.15);
    roof.castShadow = true;
    group.add(roof);

    // Rear support pillars
    const pillarGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.95, 6);
    for (const [px, pz] of [[-0.62, -1.1], [0.62, -1.1], [-0.56, 0.72], [0.56, 0.72]]) {
      const pil = new THREE.Mesh(pillarGeo, yellowMat);
      pil.position.set(px, 1.38, pz);
      group.add(pil);
    }

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), headMat);
    hl.position.set(0, 0.72, 1.44);
    group.add(hl);

    // 3 wheels (1 front, 2 rear)
    const wf = makeWheel(0.28, 0.16, tireMat, rimMat);
    wf.position.set(0, 0.28, 1.15);
    const wbl = makeWheel(0.28, 0.18, tireMat, rimMat);
    wbl.position.set(-0.72, 0.28, -0.85);
    const wbr = makeWheel(0.28, 0.18, tireMat, rimMat);
    wbr.position.set(0.72, 0.28, -0.85);
    group.add(wf, wbl, wbr);
    wheels.push(wf, wbl, wbr);

    return { mesh: group, wheels, width: 1.42, height: 1.98, length: 2.65, bottomClearance: 0, avoidAction: 'lane', isVehicle: true, isMoving: false };
  }

  if (kind === 'car') {
    const colorPick = Math.random() > 0.5 ? '#EAEAE4' : '#E8B828';
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorPick, roughness: 0.28, metalness: 0.45 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#1F2326', roughness: 0.6, metalness: 0.25 });

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.66, 3.85), bodyMat);
    lower.position.y = 0.65;
    lower.castShadow = true;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.62, 1.95), bodyMat);
    cabin.position.set(0, 1.24, -0.15);
    cabin.castShadow = true;
    group.add(cabin);

    const wsF = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.5, 0.08), glassMat);
    wsF.position.set(0, 1.22, 0.85);
    wsF.rotation.x = -0.35;
    const wsB = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.48, 0.08), glassMat);
    wsB.position.set(0, 1.22, -1.14);
    wsB.rotation.x = 0.35;
    group.add(wsF, wsB);

    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.2, 0.18), trimMat);
    bumperF.position.set(0, 0.44, 1.94);
    group.add(bumperF);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headMat);
    hlL.position.set(-0.6, 0.72, 1.93);
    const hlR = hlL.clone();
    hlR.position.x = 0.6;
    const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), tailMat);
    tlL.position.set(-0.58, 0.72, -1.93);
    const tlR = tlL.clone();
    tlR.position.x = 0.58;
    const sideMirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.14), trimMat);
    sideMirrorL.position.set(-0.92, 1.04, 0.55);
    const sideMirrorR = sideMirrorL.clone();
    sideMirrorR.position.x = 0.92;
    const grillBar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.08), rimMat);
    grillBar.position.set(0, 0.64, 1.94);
    group.add(hlL, hlR, tlL, tlR, sideMirrorL, sideMirrorR, grillBar);

    for (const [wx, wz] of [[-0.88, 1.22], [0.88, 1.22], [-0.88, -1.22], [0.88, -1.22]]) {
      const w = makeWheel(0.34, 0.22, tireMat, rimMat);
      w.position.set(wx, 0.34, wz);
      group.add(w);
      wheels.push(w);
    }

    return { mesh: group, wheels, width: 1.76, height: 1.56, length: 3.85, bottomClearance: 0, avoidAction: 'lane', isVehicle: true, isMoving: false };
  }

  if (kind === 'motorcycle') {
    const redMat = new THREE.MeshStandardMaterial({ color: '#C92A22', roughness: 0.28, metalness: 0.55 });
    const seatMat = new THREE.MeshStandardMaterial({ color: '#1B1C1E', roughness: 0.82, metalness: 0.05 });

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 1.35), seatMat);
    frame.position.set(0, 0.68, 0);
    frame.castShadow = true;
    group.add(frame);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.62), redMat);
    tank.position.set(0, 0.96, 0.25);
    tank.castShadow = true;
    group.add(tank);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.72), seatMat);
    seat.position.set(0, 0.92, -0.35);
    group.add(seat);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.88, 6), rimMat);
    fork.position.set(0, 0.82, 0.68);
    fork.rotation.x = -0.25;
    group.add(fork);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.78, 8), rimMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.24, 0.56);
    group.add(handlebar);

    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.12, 10), headMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 1.02, 0.74);
    group.add(hl);

    const wf = makeWheel(0.34, 0.1, tireMat, rimMat);
    wf.position.set(0, 0.34, 0.78);
    const wb = makeWheel(0.34, 0.1, tireMat, rimMat);
    wb.position.set(0, 0.34, -0.78);
    group.add(wf, wb);
    wheels.push(wf, wb);

    return { mesh: group, wheels, width: 0.82, height: 1.35, length: 2.0, bottomClearance: 0, avoidAction: 'lane', isVehicle: true, isMoving: false };
  }

  if (kind === 'train') {
    // Iconic Pakistan Railways green & cream express locomotive
    const pkGreen = new THREE.MeshStandardMaterial({ color: '#0B5A38', roughness: 0.38, metalness: 0.35 });
    const cream = new THREE.MeshStandardMaterial({ color: '#EFE8D5', roughness: 0.45, metalness: 0.18 });
    const gold = new THREE.MeshStandardMaterial({ color: '#F5A623', roughness: 0.3, metalness: 0.6 });
    const steel = new THREE.MeshStandardMaterial({ color: '#2F3438', roughness: 0.5, metalness: 0.72 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 3.05, 11.5), pkGreen);
    body.position.y = 2.05;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 11.52), cream);
    stripe.position.y = 1.68;
    group.add(stripe);

    const goldBand = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.14, 11.54), gold);
    goldBand.position.y = 1.34;
    group.add(goldBand);

    const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 11.5, 10, 1, false, 0, Math.PI), steel);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.scale.set(1, 0.38, 1);
    roof.position.y = 3.55;
    group.add(roof);

    // Front cab windshield & bright locomotive lamp
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.78, 0.1), glassMat);
    ws.position.set(0, 2.72, 5.76);
    group.add(ws);

    const mainLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12), headMat);
    mainLamp.rotation.x = Math.PI / 2;
    mainLamp.position.set(0, 3.32, 5.76);
    group.add(mainLamp);

    const cowcatcher = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.48, 0.46), gold);
    cowcatcher.position.set(0, 0.52, 5.88);
    group.add(cowcatcher);

    // Side windows
    const winGeo = new THREE.BoxGeometry(0.08, 0.65, 1.05);
    for (let z = -3.8; z <= 3.8; z += 1.9) {
      const wl = new THREE.Mesh(winGeo, glassMat);
      wl.position.set(-1.18, 2.55, z);
      const wr = wl.clone();
      wr.position.x = 1.18;
      group.add(wl, wr);
    }

    // Bogies / wheels
    for (const wz of [-4.1, -2.7, 2.7, 4.1]) {
      const wL = makeWheel(0.42, 0.2, steel, rimMat);
      wL.position.set(-0.98, 0.42, wz);
      const wR = makeWheel(0.42, 0.2, steel, rimMat);
      wR.position.set(0.98, 0.42, wz);
      group.add(wL, wR);
      wheels.push(wL, wR);
    }

    return { mesh: group, wheels, width: 2.28, height: 3.9, length: 11.4, bottomClearance: 0, avoidAction: 'lane', isVehicle: true, isMoving: true };
  }

  if (kind === 'barrier') {
    const stripeMat = new THREE.MeshStandardMaterial({ map: tex.warningStripe, roughness: 0.52, metalness: 0.12 });
    const legMat = new THREE.MeshStandardMaterial({ color: '#373C42', roughness: 0.45, metalness: 0.65 });
    const beaconMat = new THREE.MeshStandardMaterial({ color: '#FF9800', emissive: '#FF6D00', emissiveIntensity: 1.2 });

    const board = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.48, 0.18), stripeMat);
    board.position.y = 0.78;
    board.castShadow = true;
    group.add(board);

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.16), legMat);
    legL.position.set(-0.92, 0.46, 0);
    const legR = legL.clone();
    legR.position.x = 0.92;
    group.add(legL, legR);

    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.66), legMat);
    footL.position.set(-0.92, 0.05, 0);
    const footR = footL.clone();
    footR.position.x = 0.92;
    group.add(footL, footR);

    const lampL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), beaconMat);
    lampL.position.set(-0.85, 1.08, 0);
    const lampR = lampL.clone();
    lampR.position.x = 0.85;
    group.add(lampL, lampR);

    return { mesh: group, wheels, width: 2.08, height: 1.08, length: 0.55, bottomClearance: 0, avoidAction: 'jump', isVehicle: false, isMoving: false };
  }

  if (kind === 'crates') {
    const woodMat = new THREE.MeshStandardMaterial({ map: tex.crateWood, roughness: 0.84, metalness: 0.04 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.92, 0.98), woodMat);
    c1.position.set(-0.5, 0.46, 0);
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.86, 0.94), woodMat);
    c2.position.set(0.52, 0.43, 0.06);
    c2.rotation.y = 0.08;
    c2.castShadow = true;
    group.add(c1, c2);

    return { mesh: group, wheels, width: 1.98, height: 0.94, length: 1.0, bottomClearance: 0, avoidAction: 'jump', isVehicle: false, isMoving: false };
  }

  if (kind === 'construction') {
    const concMat = new THREE.MeshStandardMaterial({ color: '#A8A69E', roughness: 0.92, metalness: 0.04 });
    const coneMat = new THREE.MeshStandardMaterial({ color: '#EE601D', roughness: 0.48, metalness: 0.08 });
    const bandMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 });

    const block = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 0.65), concMat);
    block.position.y = 0.36;
    block.castShadow = true;
    group.add(block);

    const coneL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 8), coneMat);
    coneL.position.set(-0.72, 0.95, 0);
    const bandL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.1, 8), bandMat);
    bandL.position.set(-0.72, 0.9, 0);
    const coneR = coneL.clone();
    coneR.position.x = 0.72;
    const bandR = bandL.clone();
    bandR.position.x = 0.72;
    group.add(coneL, bandL, coneR, bandR);

    return { mesh: group, wheels, width: 2.04, height: 1.02, length: 0.68, bottomClearance: 0, avoidAction: 'jump', isVehicle: false, isMoving: false };
  }

  // overhead slideable Urdu sign gantry
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2F3A35', roughness: 0.42, metalness: 0.74 });
  const signMat = new THREE.MeshStandardMaterial({ map: tex.signs.overhead, roughness: 0.45, metalness: 0.15 });
  const stripeMat = new THREE.MeshStandardMaterial({ map: tex.warningStripe, roughness: 0.5 });

  // Overhead steel truss gantry with base footings & cross-bracing
  const baseMat = new THREE.MeshStandardMaterial({ color: '#7D807B', roughness: 0.9, metalness: 0.05 });
  const baseL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.42), baseMat);
  baseL.position.set(-1.12, 0.14, 0);
  const baseR = baseL.clone();
  baseR.position.x = 1.12;
  group.add(baseL, baseR);

  const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.3, 8), poleMat);
  poleL.position.set(-1.12, 1.7, 0);
  poleL.castShadow = true;
  const poleR = poleL.clone();
  poleR.position.x = 1.12;
  group.add(poleL, poleR);

  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.18, 0.26), poleMat);
  topBeam.position.y = 2.58;
  group.add(topBeam);

  // Overhead Urdu board (bottom edge at y = 1.24m — standing is 1.75m, sliding is ~0.82m)
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.18, 0.22), signMat);
  board.position.y = 1.88;
  board.castShadow = true;
  group.add(board);

  const lowerBar = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.22, 0.28), stripeMat);
  lowerBar.position.y = 1.24;
  group.add(lowerBar);

  const beaconMat = new THREE.MeshStandardMaterial({ color: '#FFB703', emissive: '#FF8500', emissiveIntensity: 1.4 });
  const bl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), beaconMat);
  bl.position.set(-1.12, 2.74, 0.1);
  const br = bl.clone();
  br.position.x = 1.12;
  group.add(bl, br);

  return {
    mesh: group,
    wheels,
    width: 2.15,
    height: 2.5,
    length: 0.45,
    bottomClearance: 1.14,
    avoidAction: 'slide',
    isVehicle: false,
    isMoving: false,
  };
}

let _coinDiscGeo: THREE.CylinderGeometry | null = null;
let _coinRingGeo: THREE.TorusGeometry | null = null;
let _coinGoldMat: THREE.MeshStandardMaterial | null = null;
let _coinRimMat: THREE.MeshStandardMaterial | null = null;

export function buildCoinMesh(): THREE.Group {
  if (!_coinDiscGeo) {
    _coinDiscGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12);
    _coinRingGeo = new THREE.TorusGeometry(0.28, 0.045, 6, 12);
    _coinGoldMat = new THREE.MeshStandardMaterial({
      color: '#F8BE2C',
      emissive: '#8E5800',
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.88,
    });
    _coinRimMat = new THREE.MeshStandardMaterial({
      color: '#FFE082',
      roughness: 0.18,
      metalness: 0.92,
    });
  }
  const g = new THREE.Group();
  const disc = new THREE.Mesh(_coinDiscGeo, _coinGoldMat!);
  disc.rotation.x = Math.PI / 2;
  const ring = new THREE.Mesh(_coinRingGeo!, _coinRimMat!);
  g.add(disc, ring);
  return g;
}

/**
 * Safely disposes geometries on an obstacle group removed from the scene
 * (materials and TextureBundle maps stay alive for reuse).
 */
export function disposeObstacleGeometries(group: THREE.Object3D): void {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      mesh.geometry.dispose();
    }
  });
}

export function buildPowerUpMesh(type: PowerUpType): THREE.Group {
  const g = new THREE.Group();
  const haloMat = new THREE.MeshBasicMaterial({
    color:
      type === 'magnet'
        ? '#E63946'
        : type === 'speed'
        ? '#F5A623'
        : type === 'shield'
        ? '#16985E'
        : '#FFD166',
    transparent: true,
    opacity: 0.28,
  });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 8, 24), haloMat);
  g.add(halo);

  if (type === 'magnet') {
    const redMat = new THREE.MeshStandardMaterial({ color: '#D93829', roughness: 0.3, metalness: 0.5 });
    const tipMat = new THREE.MeshStandardMaterial({ color: '#E0E4E8', roughness: 0.25, metalness: 0.9 });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.09, 10, 16, Math.PI), redMat);
    arc.rotation.z = Math.PI;
    arc.position.y = 0.04;
    const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.18), tipMat);
    tipL.position.set(-0.28, 0.12, 0);
    const tipR = tipL.clone();
    tipR.position.x = 0.28;
    g.add(arc, tipL, tipR);
  } else if (type === 'speed') {
    const boostMat = new THREE.MeshStandardMaterial({ color: '#F5A623', emissive: '#D96B00', emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.72 });
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.58, 6), boostMat);
    c1.rotation.z = -Math.PI / 2;
    c1.position.x = 0.08;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 6), boostMat);
    c2.rotation.z = -Math.PI / 2;
    c2.position.x = -0.2;
    g.add(c1, c2);
  } else if (type === 'shield') {
    const emMat = new THREE.MeshStandardMaterial({ color: '#16985E', emissive: '#0B5A38', emissiveIntensity: 0.5, roughness: 0.25, metalness: 0.65 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#F5A623', roughness: 0.25, metalness: 0.85 });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), emMat);
    core.scale.set(0.95, 1.15, 0.45);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 8, 6), rimMat);
    g.add(core, frame);
  } else {
    const starMat = new THREE.MeshStandardMaterial({ color: '#FFD166', emissive: '#F5A623', emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.85 });
    const s1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), starMat);
    const s2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), starMat);
    s2.rotation.y = Math.PI / 4;
    s2.rotation.z = Math.PI / 4;
    g.add(s1, s2);
  }

  return g;
}

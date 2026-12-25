import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CharacterAnimState, CharacterId, ModelInspection } from './types';
import { loadCharacterModelRecord } from './storage';

export interface PlayableCharacterRig {
  root: THREE.Group;
  modelRoot: THREE.Object3D;
  inspection: ModelInspection;
  setAnimState: (state: CharacterAnimState) => void;
  update: (dt: number, runSpeedRatio?: number) => void;
  dispose: () => void;
}

interface BoneMap {
  hips?: THREE.Object3D;
  spine?: THREE.Object3D;
  head?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftForeArm?: THREE.Object3D;
  rightForeArm?: THREE.Object3D;
  leftUpLeg?: THREE.Object3D;
  rightUpLeg?: THREE.Object3D;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  dupatta?: THREE.Object3D;
}

function findBone(root: THREE.Object3D, patterns: string[]): THREE.Object3D | undefined {
  let match: THREE.Object3D | undefined;
  root.traverse((obj) => {
    if (match) return;
    const name = obj.name.toLowerCase();
    for (const p of patterns) {
      if (name.includes(p)) {
        match = obj;
        return;
      }
    }
  });
  return match;
}

function extractBoneMap(root: THREE.Object3D): BoneMap {
  return {
    hips: findBone(root, ['hips', 'pelvis', 'root_hip']),
    spine: findBone(root, ['spine1', 'spine', 'torso', 'chest']),
    head: findBone(root, ['head']),
    leftArm: findBone(root, ['leftarm', 'left_arm', 'l_arm', 'upperarm_l', 'l_upperarm']),
    rightArm: findBone(root, ['rightarm', 'right_arm', 'r_arm', 'upperarm_r', 'r_upperarm']),
    leftForeArm: findBone(root, ['leftforearm', 'left_forearm', 'l_forearm', 'lowerarm_l']),
    rightForeArm: findBone(root, ['rightforearm', 'right_forearm', 'r_forearm', 'lowerarm_r']),
    leftUpLeg: findBone(root, ['leftupleg', 'left_upleg', 'l_thigh', 'thigh_l', 'leftthigh']),
    rightUpLeg: findBone(root, ['rightupleg', 'right_upleg', 'r_thigh', 'thigh_r', 'rightthigh']),
    leftLeg: findBone(root, ['leftleg', 'left_leg', 'l_calf', 'calf_l', 'leftshin']),
    rightLeg: findBone(root, ['rightleg', 'right_leg', 'r_calf', 'calf_r', 'rightshin']),
  };
}

function matchClip(clips: THREE.AnimationClip[], keywords: string[]): THREE.AnimationClip | null {
  for (const kw of keywords) {
    const found = clips.find((c) => c.name.toLowerCase().includes(kw));
    if (found) return found;
  }
  return null;
}

function buildShadowMaterial(color: string, roughness = 0.65, metalness = 0.08): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

/**
 * Builds one of four articulated, culturally distinct Pakistani character rigs.
 * Used as the ready-to-play default until the user imports their own GLB/GLTF files.
 */
function buildBuiltinPakistaniCharacter(id: CharacterId): PlayableCharacterRig {
  const root = new THREE.Group();
  root.name = `pakistani_char_${id}`;

  const palettes: Record<
    CharacterId,
    {
      skin: string;
      top: string;
      vest: string;
      pants: string;
      shoes: string;
      trim: string;
      hair: string;
      headwear?: 'cap' | 'dupatta' | 'shades' | 'pagri';
      beard?: boolean;
    }
  > = {
    zain: {
      skin: '#C88D63',
      top: '#1C3554',
      vest: '#0D5C3A',
      pants: '#E6E1D5',
      shoes: '#F7F3EA',
      trim: '#F5A623',
      hair: '#1D1815',
      headwear: 'cap',
    },
    ayesha: {
      skin: '#D6A077',
      top: '#0E7F6B',
      vest: '#F5A623',
      pants: '#F4EDE0',
      shoes: '#D93829',
      trim: '#F7C948',
      hair: '#1F1814',
      headwear: 'dupatta',
    },
    tariq: {
      skin: '#BC8258',
      top: '#24292E',
      vest: '#C83226',
      pants: '#2A2D32',
      shoes: '#3B281E',
      trim: '#F5A623',
      hair: '#191614',
      headwear: 'shades',
      beard: false,
    },
    bawaji: {
      skin: '#C3885E',
      top: '#F3EDE0',
      vest: '#3B3026',
      pants: '#EFE9DB',
      shoes: '#6E4124',
      trim: '#F5A623',
      hair: '#4A443E',
      headwear: 'pagri',
      beard: true,
    },
  };

  const p = palettes[id];
  const matSkin = buildShadowMaterial(p.skin, 0.58, 0.04);
  const matTop = buildShadowMaterial(p.top, 0.72, 0.05);
  const matVest = buildShadowMaterial(p.vest, 0.52, 0.14);
  const matPants = buildShadowMaterial(p.pants, 0.78, 0.03);
  const matShoes = buildShadowMaterial(p.shoes, 0.42, 0.12);
  const matTrim = buildShadowMaterial(p.trim, 0.35, 0.65);
  const matHair = buildShadowMaterial(p.hair, 0.82, 0.05);

  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  // Pelvis / Shalwar hip block
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.24, 12), matPants);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Spine / Torso (Kameez / Kurta / Jacket)
  const spine = new THREE.Group();
  spine.position.y = 0.12;
  hips.add(spine);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.24), matTop);
  torso.position.y = 0.25;
  torso.castShadow = true;
  spine.add(torso);

  // Lower kurta hem flap for authentic Pakistani silhouette
  const kurtaHem = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.32, 12), matTop);
  kurtaHem.position.y = -0.02;
  kurtaHem.scale.set(1.02, 1, 0.72);
  kurtaHem.castShadow = true;
  spine.add(kurtaHem);

  // Embroidered Waistcoat / Bomber Jacket panel
  if (id === 'zain' || id === 'bawaji' || id === 'tariq') {
    const vestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.26), matVest);
    vestMesh.position.y = 0.24;
    vestMesh.castShadow = true;
    spine.add(vestMesh);

    const buttonStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.275), matTrim);
    buttonStrip.position.y = 0.24;
    spine.add(buttonStrip);
  } else {
    // Ayesha embroidered gold placket + chest border
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.255), matTrim);
    placket.position.y = 0.3;
    spine.add(placket);
    const hemTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.244, 0.045, 12), matTrim);
    hemTrim.position.y = -0.16;
    hemTrim.scale.set(1.02, 1, 0.72);
    spine.add(hemTrim);
  }

  // Shoulders collar detail
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.08, 10), matTrim);
  collar.position.y = 0.52;
  spine.add(collar);

  // Head
  const head = new THREE.Group();
  head.position.y = 0.58;
  spine.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), matSkin);
  neck.position.y = 0.02;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 14), matSkin);
  skull.position.y = 0.18;
  skull.scale.set(0.95, 1.05, 0.98);
  skull.castShadow = true;
  head.add(skull);

  // Eyes (facing -Z)
  const matEye = buildShadowMaterial('#1B1B1B', 0.2, 0.1);
  const eyeGeo = new THREE.SphereGeometry(0.022, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, matEye);
  eyeL.position.set(-0.055, 0.2, -0.145);
  const eyeR = new THREE.Mesh(eyeGeo, matEye);
  eyeR.position.set(0.055, 0.2, -0.145);
  head.add(eyeL, eyeR);

  // Hair cap
  const hairMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    matHair,
  );
  hairMesh.position.y = 0.2;
  hairMesh.rotation.x = 0.15;
  head.add(hairMesh);

  let dupattaGroup: THREE.Group | undefined;

  if (p.headwear === 'cap') {
    const capTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.178, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      matVest,
    );
    capTop.position.y = 0.21;
    head.add(capTop);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.028, 0.18), matTrim);
    brim.position.set(0, 0.21, -0.17);
    brim.rotation.x = 0.12;
    head.add(brim);
  } else if (p.headwear === 'shades') {
    const shadeMat = buildShadowMaterial('#111518', 0.1, 0.85);
    const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.04), shadeMat);
    glasses.position.set(0, 0.205, -0.155);
    head.add(glasses);
  } else if (p.headwear === 'pagri') {
    const turbanMat = buildShadowMaterial('#E89E1B', 0.65, 0.08);
    const turbanBase = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.068, 10, 18), turbanMat);
    turbanBase.position.y = 0.26;
    turbanBase.rotation.x = Math.PI / 2 - 0.12;
    turbanBase.castShadow = true;
    head.add(turbanBase);
    const turbanCrown = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), turbanMat);
    turbanCrown.position.y = 0.31;
    turbanCrown.scale.set(1.05, 0.72, 1.05);
    head.add(turbanCrown);
    // Turban tail (shamla)
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.03), turbanMat);
    tail.position.set(0.08, 0.08, 0.16);
    tail.rotation.x = 0.22;
    head.add(tail);
  } else if (p.headwear === 'dupatta') {
    const matDupatta = buildShadowMaterial('#F5A623', 0.55, 0.1);
    const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.048, 8, 16), matDupatta);
    scarfCollar.rotation.x = Math.PI / 2;
    scarfCollar.position.y = 0.49;
    spine.add(scarfCollar);

    dupattaGroup = new THREE.Group();
    dupattaGroup.position.set(0, 0.48, 0.15);
    const trail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, 0.025), matDupatta);
    trail.position.y = -0.32;
    trail.castShadow = true;
    dupattaGroup.add(trail);
    spine.add(dupattaGroup);
  }

  if (p.beard) {
    // Bawaji iconic handlebar mustache + short beard
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.036, 0.045), matHair);
    mustache.position.set(0, 0.115, -0.155);
    head.add(mustache);
    const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.048, 0.032), matHair);
    tipL.position.set(-0.085, 0.135, -0.145);
    tipL.rotation.z = -0.5;
    const tipR = tipL.clone();
    tipR.position.x = 0.085;
    tipR.rotation.z = 0.5;
    head.add(tipL, tipR);
  }

  // Arms
  const makeArm = (side: number) => {
    const upperPivot = new THREE.Group();
    upperPivot.position.set(side * 0.27, 0.45, 0);
    spine.add(upperPivot);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.3, 10), matTop);
    upper.position.y = -0.14;
    upper.castShadow = true;
    upperPivot.add(upper);

    const forePivot = new THREE.Group();
    forePivot.position.y = -0.28;
    upperPivot.add(forePivot);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.26, 10), matSkin);
    forearm.position.y = -0.12;
    forearm.castShadow = true;
    forePivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), matSkin);
    hand.position.y = -0.27;
    forePivot.add(hand);

    return { upperPivot, forePivot };
  };

  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Legs
  const makeLeg = (side: number) => {
    const thighPivot = new THREE.Group();
    thighPivot.position.set(side * 0.11, -0.05, 0);
    hips.add(thighPivot);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.075, 0.42, 10), matPants);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    thighPivot.add(thigh);

    const shinPivot = new THREE.Group();
    shinPivot.position.y = -0.4;
    thighPivot.add(shinPivot);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.4, 10), matPants);
    shin.position.y = -0.19;
    shin.castShadow = true;
    shinPivot.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.09, 0.24), matShoes);
    shoe.position.set(0, -0.42, -0.05);
    shoe.castShadow = true;
    shinPivot.add(shoe);

    return { thighPivot, shinPivot };
  };

  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  let animState: CharacterAnimState = 'idle';
  let animTime = 0;

  const setAnimState = (state: CharacterAnimState) => {
    animState = state;
  };

  const update = (dt: number, runSpeedRatio = 1) => {
    animTime += dt;

    // Reset base transforms smoothly
    const damp = (cur: number, target: number, lambda = 14) =>
      THREE.MathUtils.damp(cur, target, lambda, dt);

    if (animState === 'run') {
      const freq = 6.9 + runSpeedRatio * 2.1;
      const phase = animTime * freq;
      const stride = 0.72 + runSpeedRatio * 0.14;

      hips.position.y = damp(hips.position.y, 0.91 + Math.abs(Math.sin(phase)) * 0.06, 15);
      hips.rotation.x = damp(hips.rotation.x, 0.11, 12);
      hips.rotation.y = damp(hips.rotation.y, Math.sin(phase) * 0.065, 12);
      hips.rotation.z = damp(hips.rotation.z, 0, 12);

      spine.rotation.x = damp(spine.rotation.x, 0.14, 12);
      spine.rotation.y = damp(spine.rotation.y, -Math.sin(phase) * 0.11, 12);

      legL.thighPivot.rotation.x = damp(legL.thighPivot.rotation.x, Math.sin(phase) * stride, 18);
      legR.thighPivot.rotation.x = damp(legR.thighPivot.rotation.x, -Math.sin(phase) * stride, 18);
      legL.shinPivot.rotation.x = damp(legL.shinPivot.rotation.x, Math.max(0, -Math.cos(phase) * 0.78), 18);
      legR.shinPivot.rotation.x = damp(legR.shinPivot.rotation.x, Math.max(0, Math.cos(phase) * 0.78), 18);

      armL.upperPivot.rotation.x = damp(armL.upperPivot.rotation.x, -Math.sin(phase) * 0.76, 16);
      armR.upperPivot.rotation.x = damp(armR.upperPivot.rotation.x, Math.sin(phase) * 0.76, 16);
      armL.upperPivot.rotation.z = damp(armL.upperPivot.rotation.z, 0.12, 12);
      armR.upperPivot.rotation.z = damp(armR.upperPivot.rotation.z, -0.12, 12);
      armL.forePivot.rotation.x = damp(armL.forePivot.rotation.x, -0.78, 12);
      armR.forePivot.rotation.x = damp(armR.forePivot.rotation.x, -0.78, 12);

      head.rotation.x = damp(head.rotation.x, -0.12, 12);
      if (dupattaGroup) {
        dupattaGroup.rotation.x = damp(dupattaGroup.rotation.x, 0.56 + Math.sin(phase * 1.2) * 0.16, 12);
      }
    } else if (animState === 'jump') {
      hips.position.y = damp(hips.position.y, 0.95);
      hips.rotation.x = damp(hips.rotation.x, -0.12);
      spine.rotation.x = damp(spine.rotation.x, 0.12);
      legL.thighPivot.rotation.x = damp(legL.thighPivot.rotation.x, -0.65);
      legR.thighPivot.rotation.x = damp(legR.thighPivot.rotation.x, 0.45);
      legL.shinPivot.rotation.x = damp(legL.shinPivot.rotation.x, 0.85);
      legR.shinPivot.rotation.x = damp(legR.shinPivot.rotation.x, 0.65);
      armL.upperPivot.rotation.x = damp(armL.upperPivot.rotation.x, -1.6);
      armR.upperPivot.rotation.x = damp(armR.upperPivot.rotation.x, -1.3);
      armL.forePivot.rotation.x = damp(armL.forePivot.rotation.x, -0.4);
      armR.forePivot.rotation.x = damp(armR.forePivot.rotation.x, -0.4);
      if (dupattaGroup) dupattaGroup.rotation.x = damp(dupattaGroup.rotation.x, 1.05);
    } else if (animState === 'slide') {
      hips.position.y = damp(hips.position.y, 0.36, 22);
      hips.rotation.x = damp(hips.rotation.x, -1.05, 18);
      spine.rotation.x = damp(spine.rotation.x, 0.25, 18);
      legL.thighPivot.rotation.x = damp(legL.thighPivot.rotation.x, 1.25, 18);
      legR.thighPivot.rotation.x = damp(legR.thighPivot.rotation.x, 0.85, 18);
      legL.shinPivot.rotation.x = damp(legL.shinPivot.rotation.x, 0.15, 18);
      legR.shinPivot.rotation.x = damp(legR.shinPivot.rotation.x, 1.1, 18);
      armL.upperPivot.rotation.x = damp(armL.upperPivot.rotation.x, 0.8, 16);
      armR.upperPivot.rotation.x = damp(armR.upperPivot.rotation.x, 0.8, 16);
      armL.upperPivot.rotation.z = damp(armL.upperPivot.rotation.z, 0.45, 16);
      armR.upperPivot.rotation.z = damp(armR.upperPivot.rotation.z, -0.45, 16);
      if (dupattaGroup) dupattaGroup.rotation.x = damp(dupattaGroup.rotation.x, 1.25);
    } else if (animState === 'stumble') {
      hips.position.y = damp(hips.position.y, 0.8);
      hips.rotation.x = damp(hips.rotation.x, -0.35 + Math.sin(animTime * 22) * 0.12);
      spine.rotation.x = damp(spine.rotation.x, -0.2);
      armL.upperPivot.rotation.x = -1.1;
      armR.upperPivot.rotation.x = -1.1;
      armL.upperPivot.rotation.z = 0.65;
      armR.upperPivot.rotation.z = -0.65;
      legL.thighPivot.rotation.x = -0.3;
      legR.thighPivot.rotation.x = 0.3;
    } else if (animState === 'victory') {
      const bounce = Math.abs(Math.sin(animTime * 6)) * 0.12;
      hips.position.y = damp(hips.position.y, 0.92 + bounce);
      hips.rotation.x = damp(hips.rotation.x, 0);
      hips.rotation.y = damp(hips.rotation.y, Math.sin(animTime * 3) * 0.2);
      spine.rotation.x = damp(spine.rotation.x, -0.08);
      armL.upperPivot.rotation.x = damp(armL.upperPivot.rotation.x, -2.5 + Math.sin(animTime * 8) * 0.2);
      armR.upperPivot.rotation.x = damp(armR.upperPivot.rotation.x, -2.5 - Math.sin(animTime * 8) * 0.2);
      armL.upperPivot.rotation.z = damp(armL.upperPivot.rotation.z, 0.35);
      armR.upperPivot.rotation.z = damp(armR.upperPivot.rotation.z, -0.35);
      legL.thighPivot.rotation.x = damp(legL.thighPivot.rotation.x, 0.1);
      legR.thighPivot.rotation.x = damp(legR.thighPivot.rotation.x, -0.1);
      if (dupattaGroup) dupattaGroup.rotation.x = 0.35 + Math.sin(animTime * 6) * 0.18;
    } else {
      // idle breathing stance
      const b = Math.sin(animTime * 2.4);
      hips.position.y = damp(hips.position.y, 0.92 + b * 0.014);
      hips.rotation.x = damp(hips.rotation.x, 0);
      hips.rotation.y = damp(hips.rotation.y, Math.sin(animTime * 0.9) * 0.06);
      hips.rotation.z = damp(hips.rotation.z, 0);
      spine.rotation.x = damp(spine.rotation.x, b * 0.03);
      spine.rotation.y = damp(spine.rotation.y, 0);
      legL.thighPivot.rotation.x = damp(legL.thighPivot.rotation.x, 0.06);
      legR.thighPivot.rotation.x = damp(legR.thighPivot.rotation.x, -0.06);
      legL.shinPivot.rotation.x = damp(legL.shinPivot.rotation.x, 0.04);
      legR.shinPivot.rotation.x = damp(legR.shinPivot.rotation.x, 0.04);
      armL.upperPivot.rotation.x = damp(armL.upperPivot.rotation.x, 0.06);
      armR.upperPivot.rotation.x = damp(armR.upperPivot.rotation.x, -0.06);
      armL.upperPivot.rotation.z = damp(armL.upperPivot.rotation.z, 0.12 + b * 0.02);
      armR.upperPivot.rotation.z = damp(armR.upperPivot.rotation.z, -0.12 - b * 0.02);
      armL.forePivot.rotation.x = damp(armL.forePivot.rotation.x, -0.22);
      armR.forePivot.rotation.x = damp(armR.forePivot.rotation.x, -0.22);
      head.rotation.x = damp(head.rotation.x, b * 0.025);
      if (dupattaGroup) dupattaGroup.rotation.x = 0.22 + b * 0.06;
    }
  };

  const inspection: ModelInspection = {
    source: 'builtin',
    hasSkeleton: true,
    boneCount: 11,
    meshCount: 22,
    materialCount: 7,
    animationClips: [],
    animationMode: 'procedural_bones',
    detectedHeight: 1.75,
    normalizedScale: 1,
    notes: 'No GLB uploaded yet — using articulated Pakistani rig. Import a .glb/.gltf file to replace.',
  };

  return {
    root,
    modelRoot: hips,
    inspection,
    setAnimState,
    update,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
    },
  };
}

/**
 * Loads a real GLB/GLTF ArrayBuffer with automatic inspection, orientation,
 * grounding (feet at Y=0), clip matching, procedural bone fallback, and unrigged fallback.
 */
async function buildRigFromGlbBuffer(
  buffer: ArrayBuffer,
  fileName: string,
): Promise<PlayableCharacterRig> {
  const loader = new GLTFLoader();
  const gltf = await new Promise<any>((resolve, reject) => {
    loader.parse(buffer.slice(0), '', resolve, reject);
  });

  const model: THREE.Object3D = gltf.scene;
  const root = new THREE.Group();
  root.name = `glb_char_${fileName}`;

  let meshCount = 0;
  let boneCount = 0;
  let hasSkinnedMesh = false;
  const materialSet = new Set<THREE.Material>();

  model.traverse((obj: any) => {
    if (obj.isMesh) {
      meshCount++;
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m: THREE.Material) => {
          materialSet.add(m);
          if ('envMapIntensity' in m) {
            (m as THREE.MeshStandardMaterial).envMapIntensity = 0.7;
          }
        });
      }
    }
    if (obj.isSkinnedMesh) {
      hasSkinnedMesh = true;
      if (obj.skeleton) {
        boneCount = Math.max(boneCount, obj.skeleton.bones.length);
      }
    }
    if (obj.isBone) {
      boneCount = Math.max(boneCount, 1);
    }
  });

  // Normalize scale to ~1.75m tall & ground feet at Y=0
  model.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const detectedHeight = Math.max(0.01, rawSize.y);
  const targetHeight = 1.75;
  const normalizedScale = targetHeight / detectedHeight;
  model.scale.setScalar(normalizedScale);

  // Rotate to face -Z (running direction) — most GLTF exports face +Z
  model.rotation.y = Math.PI;
  model.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= scaledBox.min.y;

  const wrapper = new THREE.Group();
  wrapper.add(model);
  root.add(wrapper);

  const clips: THREE.AnimationClip[] = gltf.animations || [];
  const mixer = clips.length > 0 ? new THREE.AnimationMixer(model) : null;
  const bones = extractBoneMap(model);
  const hasRiggedBones = hasSkinnedMesh || boneCount > 2 || Boolean(bones.leftUpLeg || bones.leftArm);

  const clipMap: Partial<Record<CharacterAnimState, THREE.AnimationAction>> = {};
  if (mixer && clips.length > 0) {
    const mapClip = (state: CharacterAnimState, keys: string[], loop = true) => {
      const c = matchClip(clips, keys);
      if (c) {
        const a = mixer.clipAction(c);
        a.loop = loop ? THREE.LoopRepeat : THREE.LoopOnce;
        a.clampWhenFinished = !loop;
        clipMap[state] = a;
      }
    };
    mapClip('idle', ['idle', 'stand', 'breath']);
    mapClip('run', ['run', 'sprint', 'jog', 'walk']);
    mapClip('jump', ['jump', 'leap'], false);
    mapClip('slide', ['slide', 'roll', 'crouch', 'duck'], false);
    mapClip('turn_left', ['left', 'turn'], false);
    mapClip('turn_right', ['right', 'turn'], false);
    mapClip('stumble', ['stumble', 'hit', 'fall', 'death', 'lose'], false);
    mapClip('victory', ['victory', 'win', 'dance', 'cheer']);
    // Fallback if clips exist with generic names like "mixamo.com"
    if (!clipMap.run && clips[0]) {
      const a = mixer.clipAction(clips[0]);
      a.loop = THREE.LoopRepeat;
      clipMap.run = a;
    }
  }

  let animationMode: ModelInspection['animationMode'] = 'body_fallback';
  let notes = '';
  if (mixer && clips.length > 0) {
    animationMode = 'clips';
    notes = `Loaded ${clips.length} animation clip(s) directly from GLB.`;
  } else if (hasRiggedBones) {
    animationMode = 'procedural_bones';
    notes = `Skeleton detected (${boneCount} bones) with no clips — driving procedural bone animations.`;
  } else {
    animationMode = 'body_fallback';
    notes = 'Static unrigged mesh — no skeleton or bones detected. Using whole-body tilt/bob/squash fallback.';
  }

  const inspection: ModelInspection = {
    source: 'glb',
    fileName,
    hasSkeleton: hasRiggedBones,
    boneCount,
    meshCount,
    materialCount: materialSet.size,
    animationClips: clips.map((c) => c.name || 'Unnamed Clip'),
    animationMode,
    detectedHeight: Number(detectedHeight.toFixed(2)),
    normalizedScale: Number(normalizedScale.toFixed(2)),
    notes,
  };

  let currentState: CharacterAnimState = 'idle';
  let activeAction: THREE.AnimationAction | null = null;
  let animTime = 0;

  const setAnimState = (state: CharacterAnimState) => {
    if (state === currentState) return;
    currentState = state;
    if (animationMode === 'clips' && mixer) {
      const next = clipMap[state] || (state === 'idle' ? clipMap.run : null);
      if (next && next !== activeAction) {
        next.reset().fadeIn(0.14).play();
        if (activeAction) activeAction.fadeOut(0.14);
        activeAction = next;
      }
    }
  };

  // Start initial idle/run action if clip exists
  if (animationMode === 'clips') {
    const initial = clipMap.idle || clipMap.run;
    if (initial) {
      initial.play();
      activeAction = initial;
    }
  }

  const update = (dt: number, runSpeedRatio = 1) => {
    animTime += dt;
    if (animationMode === 'clips' && mixer) {
      if (activeAction && currentState === 'run') {
        activeAction.timeScale = 0.78 + runSpeedRatio * 0.28;
      } else if (activeAction) {
        activeAction.timeScale = 1;
      }
      mixer.update(dt);
    }

    // Add responsive body feel for slide/jump/stumble or drive bones/body fallback
    if (animationMode === 'procedural_bones') {
      const p = animTime * (7.1 + runSpeedRatio * 2.2);
      if (currentState === 'run') {
        if (bones.leftUpLeg) bones.leftUpLeg.rotation.x = THREE.MathUtils.damp(bones.leftUpLeg.rotation.x, Math.sin(p) * 0.56, 16, dt);
        if (bones.rightUpLeg) bones.rightUpLeg.rotation.x = THREE.MathUtils.damp(bones.rightUpLeg.rotation.x, -Math.sin(p) * 0.56, 16, dt);
        if (bones.leftArm) bones.leftArm.rotation.x = THREE.MathUtils.damp(bones.leftArm.rotation.x, -Math.sin(p) * 0.52, 16, dt);
        if (bones.rightArm) bones.rightArm.rotation.x = THREE.MathUtils.damp(bones.rightArm.rotation.x, Math.sin(p) * 0.52, 16, dt);
        wrapper.position.y = THREE.MathUtils.damp(wrapper.position.y, Math.abs(Math.sin(p)) * 0.055, 16, dt);
        wrapper.rotation.x = THREE.MathUtils.damp(wrapper.rotation.x, 0.1, 12, dt);
        wrapper.scale.y = THREE.MathUtils.damp(wrapper.scale.y, 1, 14, dt);
      } else if (currentState === 'slide') {
        wrapper.rotation.x = THREE.MathUtils.damp(wrapper.rotation.x, -0.85, 16, dt);
        wrapper.scale.y = THREE.MathUtils.damp(wrapper.scale.y, 0.58, 16, dt);
        wrapper.position.y = THREE.MathUtils.damp(wrapper.position.y, 0, 16, dt);
      } else if (currentState === 'jump') {
        wrapper.rotation.x = THREE.MathUtils.damp(wrapper.rotation.x, -0.1, 14, dt);
        wrapper.scale.y = THREE.MathUtils.damp(wrapper.scale.y, 1.04, 14, dt);
      } else if (currentState === 'victory') {
        wrapper.position.y = Math.abs(Math.sin(animTime * 6)) * 0.14;
        wrapper.rotation.x = THREE.MathUtils.damp(wrapper.rotation.x, 0, 12, dt);
        wrapper.scale.y = THREE.MathUtils.damp(wrapper.scale.y, 1, 12, dt);
      } else {
        wrapper.position.y = Math.sin(animTime * 2) * 0.02;
        wrapper.rotation.x = THREE.MathUtils.damp(wrapper.rotation.x, 0, 12, dt);
        wrapper.scale.y = THREE.MathUtils.damp(wrapper.scale.y, 1, 12, dt);
      }
    } else if (animationMode === 'body_fallback') {
      const p = animTime * (7.2 + runSpeedRatio * 2.1);
      if (currentState === 'run') {
        wrapper.position.y = THREE.MathUtils.damp(wrapper.position.y, Math.abs(Math.sin(p)) * 0.08, 16, dt);
        wrapper.rotation.z = THREE.MathUtils.damp(wrapper.rotation.z, Math.sin(p) * 0.045, 16, dt);
        wrapper.rotation.x = THREE.MathUtils.damp(wrapper.rotation.x, 0.09, 12, dt);
        wrapper.scale.set(1, 1 + Math.sin(p * 2) * 0.018, 1);
      } else if (currentState === 'slide') {
        wrapper.rotation.x = THREE.MathUtils.damp(wrapper.rotation.x, -0.75, 16, dt);
        wrapper.scale.set(1.08, 0.52, 1.08);
      } else if (currentState === 'jump') {
        wrapper.rotation.x = THREE.MathUtils.damp(wrapper.rotation.x, -0.12, 14, dt);
        wrapper.scale.set(0.96, 1.08, 0.96);
      } else if (currentState === 'stumble') {
        wrapper.rotation.x = -0.35;
        wrapper.rotation.z = Math.sin(animTime * 24) * 0.18;
      } else if (currentState === 'victory') {
        wrapper.position.y = Math.abs(Math.sin(animTime * 5.5)) * 0.18;
        wrapper.rotation.z = Math.sin(animTime * 5.5) * 0.08;
      } else {
        wrapper.position.y = Math.sin(animTime * 2.2) * 0.02;
        wrapper.rotation.x = THREE.MathUtils.damp(wrapper.rotation.x, 0, 12, dt);
        wrapper.rotation.z = THREE.MathUtils.damp(wrapper.rotation.z, 0, 12, dt);
        wrapper.scale.set(1, 1, 1);
      }
    } else if (currentState === 'slide' && !clipMap.slide) {
      wrapper.scale.y = THREE.MathUtils.damp(wrapper.scale.y, 0.56, 16, dt);
    } else {
      wrapper.scale.y = THREE.MathUtils.damp(wrapper.scale.y, 1, 14, dt);
    }
  };

  return {
    root,
    modelRoot: wrapper,
    inspection,
    setAnimState,
    update,
    dispose: () => {
      if (mixer) mixer.stopAllAction();
      root.traverse((obj: any) => {
        if (obj.isMesh) {
          obj.geometry?.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m: THREE.Material) => m?.dispose());
        }
      });
    },
  };
}

/**
 * Loads the active character rig: checks IndexedDB for a user-uploaded GLB first,
 * falling back cleanly to the articulated Pakistani character rig.
 */
export async function loadPlayableCharacter(id: CharacterId): Promise<PlayableCharacterRig> {
  const stored = await loadCharacterModelRecord(id);
  if (stored && stored.buffer) {
    try {
      return await buildRigFromGlbBuffer(stored.buffer, stored.fileName);
    } catch (err) {
      console.warn(`Failed to parse stored GLB for ${id}, falling back to built-in rig:`, err);
    }
  }
  return buildBuiltinPakistaniCharacter(id);
}

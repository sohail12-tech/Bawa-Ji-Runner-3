import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CustomCityMeta } from './types';

export interface LoadedCityTemplate {
  group: THREE.Group;
  tileLength: number;
  roadWidth: number;
  meta: CustomCityMeta;
  dispose: () => void;
}

export interface CityParseOptions {
  rotationYDeg?: number;
  scaleMultiplier?: number;
  maxAniso?: number;
}

function collectTextureCount(materials: Set<THREE.Material>): number {
  const textures = new Set<THREE.Texture>();
  const mapKeys = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'emissiveMap',
    'aoMap',
    'bumpMap',
    'alphaMap',
  ];
  materials.forEach((mat) => {
    const anyMat = mat as unknown as Record<string, unknown>;
    for (const key of mapKeys) {
      const val = anyMat[key];
      if (val && (val as THREE.Texture).isTexture) {
        textures.add(val as THREE.Texture);
      }
    }
  });
  return textures.size;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) * 0.5 : sorted[mid];
}

/**
 * Parses a user-imported .GLB city file with full PBR texture preservation,
 * automatic road-axis alignment (-Z), DoubleSide material safety, raycast road-surface
 * grounding (flush to Y = 0), and seamless tile length measurement.
 */
export async function parseCityGlb(
  buffer: ArrayBuffer,
  fileName: string,
  id: string,
  options: CityParseOptions = {},
): Promise<LoadedCityTemplate> {
  if (!buffer || buffer.byteLength < 12) {
    throw new Error('The selected file is empty or too small to be a valid GLB model.');
  }

  // Validate GLB binary magic header ('glTF' = 0x46546C67)
  const headerView = new DataView(buffer);
  const magic = headerView.getUint32(0, true);
  if (magic !== 0x46546c67) {
    throw new Error('Invalid GLB header. Please choose a binary .glb file (not .gltf/.zip/text).');
  }

  const maxAniso = options.maxAniso ?? 4;
  const loader = new GLTFLoader();
  const gltf = await new Promise<{ scene: THREE.Object3D }>((resolve, reject) => {
    loader.parse(
      buffer.slice(0),
      '',
      resolve,
      (err) => reject(err instanceof Error ? err : new Error('GLTFLoader failed to parse city GLB.')),
    );
  });

  const model = gltf.scene;
  let meshCount = 0;
  const materialSet = new Set<THREE.Material>();

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      meshCount++;
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.frustumCulled = true;
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          materialSet.add(m);
          const std = m as THREE.MeshStandardMaterial;
          // Ensure thin walls, shop signs, leaves, and single-plane roads stay visible from both sides
          if (std.side !== THREE.DoubleSide) {
            std.side = THREE.DoubleSide;
          }
          if ('envMapIntensity' in std) {
            std.envMapIntensity = 0.72;
          }
          if (std.map) {
            std.map.colorSpace = THREE.SRGBColorSpace;
            std.map.anisotropy = Math.min(8, Math.max(1, maxAniso));
            std.map.needsUpdate = true;
          }
          if (std.emissiveMap) {
            std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
            std.emissiveMap.needsUpdate = true;
          }
          // Avoid completely black unlit surfaces when artists exported metalness = 1 without roughness maps
          if ('metalness' in std && typeof std.metalness === 'number' && std.metalness > 0.85 && !std.metalnessMap) {
            std.metalness = 0.45;
          }
          std.needsUpdate = true;
        });
      }
    }
  });

  if (meshCount === 0) {
    throw new Error('This GLB file contains no 3D meshes.');
  }

  // Measure raw unrotated bounds
  model.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);

  const detectedWidth = Math.max(0.01, rawSize.x);
  const detectedHeight = Math.max(0.01, rawSize.y);
  const detectedLength = Math.max(0.01, rawSize.z);

  // Auto-align longest horizontal axis to run along -Z (forward runner direction)
  const autoRotateDeg = detectedWidth > detectedLength * 1.15 ? 90 : 0;
  const effectiveRotationDeg =
    typeof options.rotationYDeg === 'number' ? options.rotationYDeg : autoRotateDeg;

  const rotPivot = new THREE.Group();
  rotPivot.add(model);
  rotPivot.rotation.y = THREE.MathUtils.degToRad(effectiveRotationDeg);
  rotPivot.updateMatrixWorld(true);

  const rotBox = new THREE.Box3().setFromObject(rotPivot);
  const rotSize = new THREE.Vector3();
  rotBox.getSize(rotSize);

  // Compute smart base scale so the road fits comfortably around a 3-lane (~8.4m) runner corridor:
  // Handles models exported in centimeters, millimeters, inches, or giant city tiles cleanly.
  let baseScale = 1;
  const longestZ = Math.max(0.01, rotSize.z);
  const spanX = Math.max(0.01, rotSize.x);
  if (spanX < 14 || longestZ < 24) {
    baseScale = Math.max(20 / spanX, 46 / longestZ);
  } else if (longestZ > 180) {
    baseScale = 100 / longestZ;
  } else if (spanX > 160) {
    baseScale = 90 / spanX;
  }

  const scaleMultiplier = Math.max(0.25, Math.min(4, options.scaleMultiplier ?? 1));
  const finalScale = baseScale * scaleMultiplier;
  rotPivot.scale.setScalar(finalScale);
  rotPivot.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(rotPivot);
  const center = new THREE.Vector3();
  const scaledSize = new THREE.Vector3();
  scaledBox.getCenter(center);
  scaledBox.getSize(scaledSize);

  // Center X & Z first, tentatively align bottom to Y = 0
  rotPivot.position.x -= center.x;
  rotPivot.position.z -= center.z;
  rotPivot.position.y -= scaledBox.min.y;
  rotPivot.updateMatrixWorld(true);

  // Raycast downward across the central running lanes to find the ACTUAL road surface height
  // and check whether buildings are blocking the center corridor.
  const raycaster = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const downDir = new THREE.Vector3(0, -1, 0);
  const sampleXs = [-2.6, 0, 2.6];
  const sampleCountZ = 9;
  const halfZ = Math.max(4, scaledSize.z * 0.4);
  const rayTop = Math.max(30, scaledSize.y + 10);

  const lowHits: number[] = [];
  let tallBlockerCount = 0;

  const wrapper = new THREE.Group();
  wrapper.name = `custom_city_${id}`;
  wrapper.add(rotPivot);
  wrapper.updateMatrixWorld(true);

  for (const sx of sampleXs) {
    for (let i = 0; i < sampleCountZ; i++) {
      const sz = -halfZ + (i / (sampleCountZ - 1)) * (halfZ * 2);
      origin.set(sx, rayTop, sz);
      raycaster.set(origin, downDir);
      const hits = raycaster.intersectObject(rotPivot, true);
      if (hits.length > 0) {
        // Lowest upward-facing hit approximates the road/ground beneath overhangs
        const lowestY = hits[hits.length - 1].point.y;
        const highestY = hits[0].point.y;
        lowHits.push(lowestY);
        if (highestY - lowestY > 2.4) {
          tallBlockerCount++;
        }
      }
    }
  }

  let roadAligned = false;
  if (lowHits.length >= 3) {
    // Shift entire city vertically so the detected median road surface sits exactly at Y = 0
    const roadY = median(lowHits);
    rotPivot.position.y -= roadY;
    rotPivot.updateMatrixWorld(true);
    roadAligned = true;
  }

  // Re-evaluate corridor clearance after grounding
  const totalSamples = sampleXs.length * sampleCountZ;
  const corridorClear = tallBlockerCount < totalSamples * 0.35;

  // Compute exact seamless repeating length along Z (slightly snug so edges connect cleanly with zero gaps)
  const tileLength = Math.max(22, Math.min(140, scaledSize.z * 0.99));
  const roadWidth = Math.max(8.4, Math.min(60, scaledSize.x));

  const cleanName =
    fileName
      .replace(/\.(glb|gltf)$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim() || 'Imported City';

  const meta: CustomCityMeta = {
    id,
    name: cleanName,
    fileName,
    sizeBytes: buffer.byteLength,
    meshCount,
    materialCount: materialSet.size,
    textureCount: collectTextureCount(materialSet),
    detectedWidth: Number(detectedWidth.toFixed(1)),
    detectedHeight: Number(detectedHeight.toFixed(1)),
    detectedLength: Number(detectedLength.toFixed(1)),
    importedAt: Date.now(),
    rotationYDeg: effectiveRotationDeg,
    scaleMultiplier,
    corridorClear,
    roadAligned,
  };

  const dispose = () => {
    const geometries = new Set<THREE.BufferGeometry>();
    const textures = new Set<THREE.Texture>();
    const mapKeys = [
      'map',
      'normalMap',
      'roughnessMap',
      'metalnessMap',
      'emissiveMap',
      'aoMap',
      'bumpMap',
      'alphaMap',
    ];
    wrapper.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry) {
        geometries.add(mesh.geometry);
      }
    });
    materialSet.forEach((m) => {
      const anyMat = m as unknown as Record<string, unknown>;
      for (const key of mapKeys) {
        const val = anyMat[key];
        if (val && (val as THREE.Texture).isTexture) textures.add(val as THREE.Texture);
      }
      m.dispose();
    });
    textures.forEach((t) => t.dispose());
    geometries.forEach((g) => g.dispose());
  };

  return { group: wrapper, tileLength, roadWidth, meta, dispose };
}

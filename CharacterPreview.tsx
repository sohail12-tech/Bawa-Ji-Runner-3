import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CharacterAnimState, CharacterId, ModelInspection } from '../game/types';
import { loadPlayableCharacter, PlayableCharacterRig } from '../game/characterLoader';

interface CharacterPreviewProps {
  characterId: CharacterId;
  animState: CharacterAnimState;
  reloadKey?: number;
  onInspected?: (inspection: ModelInspection) => void;
}

export function CharacterPreview({
  characterId,
  animState,
  reloadKey = 0,
  onInspected,
}: CharacterPreviewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<PlayableCharacterRig | null>(null);
  const animStateRef = useRef<CharacterAnimState>(animState);
  const yawRef = useRef<number>(Math.PI + 0.28);
  const draggingRef = useRef<boolean>(false);
  const lastXRef = useRef<number>(0);

  useEffect(() => {
    animStateRef.current = animState;
    rigRef.current?.setAnimState(animState);
  }, [animState]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSw = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSw,
      alpha: true,
      powerPreference: 'default',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSw ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const w = Math.max(120, container.clientWidth || 320);
    const h = Math.max(120, container.clientHeight || 300);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 40);
    camera.position.set(0, 1.4, 3.85);
    camera.lookAt(0, 0.92, 0);

    const hemi = new THREE.HemisphereLight('#C6E6FF', '#6B5237', 1.15);
    const key = new THREE.DirectionalLight('#FFE4B0', 2.0);
    key.position.set(4, 6, 5);
    const rim = new THREE.DirectionalLight('#16985E', 0.9);
    rim.position.set(-4, 3, -3);
    scene.add(hemi, key, rim);

    // Circular plinth stand
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.15, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: '#113A28', roughness: 0.48, metalness: 0.25 }),
    );
    plinth.position.y = -0.07;
    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.035, 8, 32),
      new THREE.MeshStandardMaterial({ color: '#F5A623', roughness: 0.28, metalness: 0.78 }),
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.0;
    scene.add(plinth, goldRing);

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();

    const load = async () => {
      const rig = await loadPlayableCharacter(characterId);
      if (disposed) {
        rig.dispose();
        return;
      }
      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        rigRef.current.dispose();
      }
      rigRef.current = rig;
      rig.setAnimState(animStateRef.current);
      rig.root.rotation.y = yawRef.current;
      scene.add(rig.root);
      onInspected?.(rig.inspection);
    };
    load();

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (rigRef.current) {
        if (!draggingRef.current) {
          yawRef.current += dt * 0.42;
        }
        rigRef.current.root.rotation.y = yawRef.current;
        rigRef.current.update(dt, 1);
      }

      renderer.render(scene, camera);
      if (isSw) {
        frameId = window.setTimeout(tick, 90);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    const ro = new ResizeObserver(() => {
      if (disposed) return;
      const nw = Math.max(120, container.clientWidth);
      const nh = Math.max(120, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
    });
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        rigRef.current.dispose();
        rigRef.current = null;
      }
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [characterId, reloadKey]);

  const onPointerDown = (e: React.PointerEvent) => {
    draggingRef.current = true;
    lastXRef.current = e.clientX;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastXRef.current;
    lastXRef.current = e.clientX;
    yawRef.current += dx * 0.012;
  };
  const onPointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div
      ref={mountRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
      className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
    />
  );
}

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ActivePowerUp,
  CharacterId,
  CustomCityMeta,
  PowerUpType,
  RunHudState,
  TurnPrompt,
  ZONES,
  ZONE_ORDER,
  ZoneId,
} from './types';
import { createTextureBundle, TextureBundle } from './textures';
import { loadPlayableCharacter, PlayableCharacterRig } from './characterLoader';
import {
  buildCoinMesh,
  buildObstacleMesh,
  buildPowerUpMesh,
  disposeObstacleGeometries,
  ObstacleInstance,
  ObstacleKind,
} from './entities';
import {
  buildEnvironmentChunk,
  CHUNK_LENGTH,
  disposeChunkGroup,
  EnvironmentChunk,
} from './environments';
import { GameAudioManager } from './audioManager';
import { LoadedCityTemplate, parseCityGlb } from './cityLoader';
import { loadCityModelRecord } from './storage';

export interface RunSummary {
  score: number;
  distance: number;
  coins: number;
  jumps: number;
  slides: number;
  vehicles: number;
  powerups: number;
  turns: number;
  nearMisses: number;
  zoneReached: ZoneId;
}

interface CoinItem {
  mesh: THREE.Group;
  lane: number;
  y: number;
  z: number;
  collected: boolean;
}

interface PowerUpItem {
  type: PowerUpType;
  mesh: THREE.Group;
  lane: number;
  z: number;
  collected: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const LANE_POSITIONS = [-2.6, 0, 2.6];
const BASE_SPEED = 15.2;
const MAX_SPEED = 32.0;
const GRAVITY = -40;
const JUMP_VELOCITY = 14.9;
const SLIDE_DURATION = 0.68;
const ZONE_SEGMENT_METERS = 110;
const PARTICLE_POOL_SIZE = 36;

// Reusable scratch colors/vectors to avoid GC inside render loop
const _skyColor = new THREE.Color();
const _targetFogColor = new THREE.Color();
const _targetSunColor = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetHemiGround = new THREE.Color();
const _tmpVec = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class RunnerGameEngine {
  private container: HTMLElement;
  private audio: GameAudioManager;
  private onHudUpdate: (hud: RunHudState) => void;
  private onGameOver: (summary: RunSummary) => void;
  private onBestScoreRef: () => number;
  private onCityError?: (message: string | null) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private fog: THREE.Fog;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private textures: TextureBundle;

  private playerPivot = new THREE.Group();
  private shieldSphere: THREE.Mesh;
  private playerShadow: THREE.Mesh;
  private characterRig: PlayableCharacterRig | null = null;
  private activeCharacterId: CharacterId = 'zain';

  private chunks: EnvironmentChunk[] = [];
  private selectedCityId = 'default';
  private customCityTemplate: LoadedCityTemplate | null = null;
  private customCityTiles: THREE.Group[] = [];
  private customCityGround: THREE.Mesh | null = null;
  private skyDome: THREE.Mesh;
  private groundRaycaster = new THREE.Raycaster();
  private groundRayOrigin = new THREE.Vector3();
  private groundRayDown = new THREE.Vector3(0, -1, 0);
  private cityErrorMessage: string | null = null;
  private cityLoadSeq = 0;
  private obstacles: ObstacleInstance[] = [];
  private coins: CoinItem[] = [];
  private powerUps: PowerUpItem[] = [];
  private particles: Particle[] = [];

  private particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  private coinMatGold = new THREE.MeshBasicMaterial({ color: '#FFD166' });
  private dustMat = new THREE.MeshBasicMaterial({ color: '#D8C9AA' });
  private shieldBurstMat = new THREE.MeshBasicMaterial({ color: '#16985E' });

  // Gameplay state
  private mode: 'menu' | 'playing' | 'paused' | 'gameover' = 'menu';
  private lane = 1; // 0=left, 1=middle, 2=right
  private targetX = 0;
  private playerX = 0;
  private playerY = 0;
  private velocityY = 0;
  private isJumping = false;
  private jumpBufferTimer = 0;
  private isSliding = false;
  private slideTimer = 0;
  private turnTilt = 0;
  private cameraShake = 0;
  private landingDip = 0;
  private bankAngle = 0;

  private runSpeed = BASE_SPEED;
  private distance = 0;
  private score = 0;
  private coinsCollected = 0;
  private vehiclesAvoided = 0;
  private jumpsCount = 0;
  private slidesCount = 0;
  private nearMissCount = 0;
  private powerupsCollected = 0;
  private turnsHit = 0;
  private currentZoneIndex = 0;
  private zoneOffset = 0;
  private currentZone: ZoneId = 'lahore_station';
  private nextSpawnZ = -34;
  private nextTurnDistance = 125;
  private lastChunkZ = 0;
  private totalChunksBuilt = 0;
  private newBestTriggered = false;
  private footstepTimer = 0;
  private lastGroundY = 0;
  private lastSampledX = 999;
  private elapsedTime = 0;
  private nextMilestoneDist = 200;

  private powerUpTimers: Record<PowerUpType, number> = {
    magnet: 0,
    speed: 0,
    shield: 0,
    multiplier: 0,
  };
  private powerUpDurations: Record<PowerUpType, number> = {
    magnet: 10,
    speed: 6.5,
    shield: 12,
    multiplier: 12,
  };

  private warningText: string | null = null;
  private warningTimer = 0;
  private toastText: string | null = null;
  private toastTimer = 0;
  private turnPrompt: TurnPrompt | null = null;
  private activeTurnArch: { z: number; direction: 'left' | 'right' | 'choice'; resolved: boolean } | null = null;

  private frameId = 0;
  private lastTime = 0;
  private hudThrottle = 0;
  private menuOrbitAngle = 0;
  private disposed = false;

  // Lightweight single-draw-call snowfall system (zero GC allocations)
  private snowPoints: THREE.Points | null = null;
  private snowPositions: Float32Array | null = null;
  private snowSeeds: Float32Array | null = null;

  private resizeObserver: ResizeObserver;
  private handleContextLost: (e: Event) => void;
  private handleContextRestored: () => void;

  constructor(options: {
    container: HTMLElement;
    audio: GameAudioManager;
    characterId: CharacterId;
    selectedCityId?: string;
    onHudUpdate: (hud: RunHudState) => void;
    onGameOver: (summary: RunSummary) => void;
    getBestScore: () => number;
    onCityError?: (message: string | null) => void;
  }) {
    this.container = options.container;
    this.audio = options.audio;
    this.onHudUpdate = options.onHudUpdate;
    this.onGameOver = options.onGameOver;
    this.onBestScoreRef = options.getBestScore;
    this.onCityError = options.onCityError;
    this.activeCharacterId = options.characterId;
    this.selectedCityId = options.selectedCityId || 'default';

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 1.5),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = isTouch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.container.appendChild(this.renderer.domElement);

    this.handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    this.handleContextRestored = () => {
      this.renderer.render(this.scene, this.camera);
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();
    const initialZone = ZONES.lahore_station;
    this.scene.background = new THREE.Color('#CBE4F5');
    this.fog = new THREE.Fog('#CBE4F5', 110, 340);
    this.scene.fog = this.fog;

    // Realistic outdoor gradient sky dome with warm sun disc, atmospheric halo & soft drifting clouds
    const skyGeo = new THREE.SphereGeometry(285, 28, 18);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#236CB0') },
        horizonColor: { value: new THREE.Color('#F3CFA2') },
        bottomColor: { value: new THREE.Color('#9E8E76') },
        sunDir: { value: new THREE.Vector3(0.32, 0.34, -0.88).normalize() },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        uniform float uTime;
        varying vec3 vWorldPos;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = dir.y;
          vec3 col = h >= 0.0
            ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.52))
            : mix(horizonColor, bottomColor, clamp(-h * 3.0, 0.0, 1.0));

          // Soft sunlit clouds drifting calmly overhead
          if (h > 0.03) {
            vec2 cloudUv = dir.xz / (h + 0.22) * 1.4 + vec2(uTime * 0.012, uTime * 0.004);
            float c = noise2(cloudUv) * 0.6 + noise2(cloudUv * 2.1 + 3.1) * 0.4;
            float cloudMask = smoothstep(0.54, 0.80, c) * smoothstep(0.03, 0.24, h) * (1.0 - smoothstep(0.65, 0.98, h));
            col = mix(col, vec3(1.0, 0.96, 0.90), cloudMask * 0.42);
          }

          // Warm golden sun disc + soft scattering halo
          float sunDot = max(dot(dir, sunDir), 0.0);
          col += vec3(1.0, 0.86, 0.58) * pow(sunDot, 12.0) * 0.32;
          col += vec3(1.0, 0.96, 0.82) * smoothstep(0.9965, 0.9992, sunDot) * 1.15;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    // Studio environment reflections for metals, vehicles, coins
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(54, w / h, 0.12, 420);
    this.camera.position.set(0, 2.65, 5.15);
    this.camera.lookAt(0, 1.35, -9.5);

    // Three-point warm/cool outdoor Pakistani golden-hour rig
    this.hemiLight = new THREE.HemisphereLight(initialZone.hemiSky, initialZone.hemiGround, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(initialZone.sunColor, initialZone.sunIntensity);
    this.sunLight.position.set(16, 28, 12);
    if (!this.isSoftwareGl) {
      const shadowSize = window.innerWidth >= 768 ? 1024 : 512;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 90;
      this.sunLight.shadow.camera.left = -22;
      this.sunLight.shadow.camera.right = 22;
      this.sunLight.shadow.camera.top = 26;
      this.sunLight.shadow.camera.bottom = -26;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.025;
    }
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight('#FFE5B4', 0.65);
    this.rimLight.position.set(-14, 12, -22);
    this.scene.add(this.rimLight);

    this.textures = createTextureBundle(this.renderer.capabilities.getMaxAnisotropy());

    // Runner pivot + soft radial contact shadow + shield visual bubble
    this.playerShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.45),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.6,
      }),
    );
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.playerShadow.position.y = 0.03;
    this.scene.add(this.playerShadow);

    this.shieldSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.22, 16, 14),
      new THREE.MeshBasicMaterial({
        color: '#16985E',
        transparent: true,
        opacity: 0.24,
        wireframe: false,
        depthWrite: false,
      }),
    );
    this.shieldSphere.position.y = 0.95;
    this.shieldSphere.visible = false;
    this.playerPivot.add(this.shieldSphere);
    this.scene.add(this.playerPivot);

    // Pre-allocate pooled particles (zero runtime Mesh allocations or GC spikes!)
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, this.dustMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 99,
        maxLife: 1,
      });
    }

    // Gentle continuous snowfall (single GPU draw call, zero lag on mobile!)
    const SNOW_COUNT = this.isSoftwareGl || 'ontouchstart' in window ? 160 : 220;
    this.snowPositions = new Float32Array(SNOW_COUNT * 3);
    this.snowSeeds = new Float32Array(SNOW_COUNT);
    for (let i = 0; i < SNOW_COUNT; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 34;
      this.snowPositions[i * 3 + 1] = Math.random() * 14 + 0.5;
      this.snowPositions[i * 3 + 2] = -Math.random() * 48 + 8;
      this.snowSeeds[i] = Math.random() * Math.PI * 2;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    const snowMatPoints = new THREE.PointsMaterial({
      map: this.textures.snowflake,
      color: '#FFFFFF',
      size: 0.24,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.snowPoints = new THREE.Points(snowGeo, snowMatPoints);
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);

    // Only build the built-in route when 'default' is selected — never flash old scenery behind a custom GLB city
    this.setCharacter(options.characterId);
    if (this.selectedCityId !== 'default') {
      void this.setCity(this.selectedCityId);
    } else {
      this.buildDefaultChunks();
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  public async setCharacter(id: CharacterId): Promise<void> {
    this.activeCharacterId = id;
    const nextRig = await loadPlayableCharacter(id);
    if (this.disposed) {
      nextRig.dispose();
      return;
    }
    if (this.characterRig) {
      this.playerPivot.remove(this.characterRig.root);
      this.characterRig.dispose();
    }
    this.characterRig = nextRig;
    this.characterRig.setAnimState(this.mode === 'playing' ? 'run' : 'idle');
    this.playerPivot.add(nextRig.root);
  }

  public async setCity(
    cityId: string,
    override?: { rotationYDeg?: number; scaleMultiplier?: number },
  ): Promise<{ ok: boolean; error?: string; meta?: CustomCityMeta }> {
    const seq = ++this.cityLoadSeq;
    this.selectedCityId = cityId;
    this.cityErrorMessage = null;
    this.onCityError?.(null);

    // Always clear all old environment chunks, dynamic obstacles & street choice prompts first
    this.clearDefaultChunks();
    this.clearDynamicEntities();
    this.activeTurnArch = null;
    this.turnPrompt = null;

    if (cityId === 'default') {
      this.clearCustomCity();
      this.applyZoneLighting('lahore_station');
      this.buildDefaultChunks();
      this.emitHud();
      return { ok: true };
    }

    const record = await loadCityModelRecord(cityId);
    if (this.disposed || seq !== this.cityLoadSeq) {
      return { ok: false, error: 'City load cancelled.' };
    }
    if (!record || !record.buffer) {
      this.clearCustomCity();
      const msg = 'Saved city GLB file was not found in browser storage. Please import the .glb file again in CITY SELECT.';
      this.cityErrorMessage = msg;
      this.onCityError?.(msg);
      this.emitHud();
      return { ok: false, error: msg };
    }

    try {
      const template = await parseCityGlb(record.buffer, record.meta.fileName, record.id, {
        rotationYDeg: override?.rotationYDeg ?? record.meta.rotationYDeg,
        scaleMultiplier: override?.scaleMultiplier ?? record.meta.scaleMultiplier,
        maxAniso: this.renderer.capabilities.getMaxAnisotropy(),
      });
      if (this.disposed || seq !== this.cityLoadSeq) {
        template.dispose();
        return { ok: false, error: 'City load cancelled.' };
      }
      this.clearCustomCity();
      this.customCityTemplate = template;
      this.applyCustomCityLighting();
      this.buildCustomCityTiles();
      this.emitHud();
      return { ok: true, meta: template.meta };
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unable to parse city GLB file.';
      console.error('Failed to load imported city GLB:', err);
      this.clearCustomCity();
      const msg = `Failed to load "${record.meta.name}": ${reason}`;
      this.cityErrorMessage = msg;
      this.onCityError?.(msg);
      this.emitHud();
      return { ok: false, error: msg };
    }
  }

  private clearDefaultChunks(): void {
    this.chunks.forEach((c) => {
      this.scene.remove(c.group);
      disposeChunkGroup(c.group);
    });
    this.chunks = [];
  }

  private applyZoneLighting(zoneId: ZoneId): void {
    const z = ZONES[zoneId];
    const skyUniforms = (this.skyDome.material as THREE.ShaderMaterial).uniforms;
    skyUniforms.topColor.value.set(z.skyTop);
    skyUniforms.horizonColor.value.set(z.skyHorizon);
    skyUniforms.bottomColor.value.set(z.hemiGround);
    (this.scene.background as THREE.Color).set(z.skyHorizon);
    this.fog.color.set(z.fogColor);
    this.fog.near = z.fogNear;
    this.fog.far = z.fogFar;
    this.sunLight.color.set(z.sunColor);
    this.sunLight.intensity = z.sunIntensity;
    this.hemiLight.color.set(z.hemiSky);
    this.hemiLight.groundColor.set(z.hemiGround);
    this.hemiLight.intensity = 0.95;
  }

  private applyCustomCityLighting(): void {
    // Bright, crisp clear Lahore daylight so GLB road, buildings, shops & trees read sharply
    const skyUniforms = (this.skyDome.material as THREE.ShaderMaterial).uniforms;
    skyUniforms.topColor.value.set('#2874BA');
    skyUniforms.horizonColor.value.set('#DCEEFB');
    skyUniforms.bottomColor.value.set('#8E8A7F');
    (this.scene.background as THREE.Color).set('#DCEEFB');
    this.fog.color.set('#DCEEFB');
    this.fog.near = 120;
    this.fog.far = 360;
    this.sunLight.color.set('#FFF6E3');
    this.sunLight.intensity = 2.65;
    this.hemiLight.color.set('#BFE4FF');
    this.hemiLight.groundColor.set('#7D7666');
    this.hemiLight.intensity = 1.25;
  }

  private clearCustomCity(): void {
    this.customCityTiles.forEach((t) => this.scene.remove(t));
    this.customCityTiles = [];
    if (this.customCityGround) {
      this.scene.remove(this.customCityGround);
      this.customCityGround.geometry.dispose();
      (this.customCityGround.material as THREE.Material).dispose();
      this.customCityGround = null;
    }
    if (this.customCityTemplate) {
      this.customCityTemplate.dispose();
      this.customCityTemplate = null;
    }
  }

  private buildDefaultChunks(): void {
    this.clearDefaultChunks();
    this.totalChunksBuilt = 0;
    for (let i = 0; i < 6; i++) {
      const chunk = buildEnvironmentChunk('lahore_station', this.textures);
      const z = 14 - i * CHUNK_LENGTH;
      chunk.group.position.z = z;
      this.scene.add(chunk.group);
      this.chunks.push(chunk);
      this.lastChunkZ = z;
      this.totalChunksBuilt++;
    }
  }

  private buildCustomCityTiles(): void {
    if (!this.customCityTemplate) return;
    this.customCityTiles.forEach((t) => this.scene.remove(t));
    this.customCityTiles = [];

    const len = this.customCityTemplate.tileLength;
    // Far-below subtle horizon skirt so empty void never appears outside the city GLB edges
    // (Sits 0.55m BELOW the GLB road surface so it NEVER hides or fights the GLB's own road!)
    if (!this.customCityGround) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#8E8A7F',
        roughness: 0.96,
        metalness: 0.0,
      });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 560), mat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -0.55, -180);
      ground.receiveShadow = true;
      this.scene.add(ground);
      this.customCityGround = ground;
    }

    const tileCount = Math.max(4, Math.ceil(320 / len) + 1);
    for (let i = 0; i < tileCount; i++) {
      const clone = this.customCityTemplate.group.clone(true);
      // Place tile 0 centered slightly ahead so the road is right under the runner immediately
      const z = 4 - i * len;
      clone.position.z = z;
      this.scene.add(clone);
      this.customCityTiles.push(clone);
      this.lastChunkZ = z;
    }
  }

  /**
   * Samples the actual GLB road surface Y directly beneath (x, z) so the player runs ON the road.
   */
  private sampleGroundY(x: number, z: number): number {
    if (!this.customCityTemplate || this.customCityTiles.length === 0) return 0;
    if (Math.abs(x - this.lastSampledX) < 0.08) return this.lastGroundY;
    this.lastSampledX = x;
    this.groundRayOrigin.set(x, 2.2, z);
    this.groundRaycaster.set(this.groundRayOrigin, this.groundRayDown);
    this.groundRaycaster.far = 3.2;
    const hits = this.groundRaycaster.intersectObjects(this.customCityTiles, true);
    if (hits.length > 0) {
      const y = hits[0].point.y;
      if (y >= -0.6 && y <= 1.2) {
        if (Math.abs(y - this.lastGroundY) < 0.018) return this.lastGroundY;
        this.lastGroundY = y;
        return y;
      }
    }
    return this.lastGroundY * 0.92;
  }

  public startRun(): void {
    this.audio.unlock();
    this.resetWorldState();
    this.mode = 'playing';
    this.characterRig?.setAnimState('run');
    this.audio.startMusic();
    this.audio.startCommentary();
    this.showToast(
      this.customCityTemplate ? this.customCityTemplate.meta.name : 'Lahore Railway Station',
      2.4,
    );
    this.emitHud();
  }

  public pause(): void {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.audio.stopMusic();
    this.audio.pauseCommentary();
  }

  public resume(): void {
    if (this.mode !== 'paused') return;
    this.mode = 'playing';
    this.lastTime = performance.now();
    this.audio.startMusic();
    this.audio.resumeCommentary();
  }

  public returnToMenu(): void {
    this.mode = 'menu';
    this.audio.stopMusic();
    this.audio.stopCommentary();
    this.resetWorldState();
    this.characterRig?.setAnimState('idle');
    this.emitHud();
  }

  public handleInput(action: 'left' | 'right' | 'jump' | 'slide'): void {
    if (this.mode !== 'playing') return;
    this.audio.unlock();

    // Check active 3-way street intersection: player chooses Left Street, Right Street, or Straight Forward
    if (
      this.activeTurnArch &&
      !this.activeTurnArch.resolved &&
      this.activeTurnArch.z > -24 &&
      this.activeTurnArch.z < 6
    ) {
      const wantsLeft = action === 'left';
      const wantsRight = action === 'right';
      const matchesSingle = action === this.activeTurnArch.direction;
      const matchesChoice = this.activeTurnArch.direction === 'choice' && (wantsLeft || wantsRight);

      if (matchesSingle || matchesChoice) {
        this.activeTurnArch.resolved = true;
        this.turnsHit++;
        this.score += 150 * this.getMultiplier();
        this.bankAngle = wantsLeft ? 0.16 : -0.16;
        this.turnPrompt = null;

        // Smoothly transition into the chosen Pakistani side street zone when on default route
        if (!this.customCityTemplate) {
          const step = wantsLeft ? -1 : 1;
          this.zoneOffset = (this.zoneOffset + step + ZONE_ORDER.length) % ZONE_ORDER.length;
          this.currentZoneIndex =
            (Math.floor(this.distance / ZONE_SEGMENT_METERS) + this.zoneOffset) % ZONE_ORDER.length;
          this.currentZone = ZONE_ORDER[this.currentZoneIndex];
          const meta = ZONES[this.currentZone];
          this.showToast(
            `${wantsLeft ? '← Left Street' : 'Right Street →'} · ${meta.label} (+150)`,
            2.1,
          );
          if (meta.cityCallout) {
            this.audio.notifyEvent(meta.cityCallout);
          }
        } else {
          this.showToast(wantsLeft ? '← Left Street +150' : 'Right Street → +150', 1.6);
        }

        this.audio.trigger('near_miss');
        this.spawnBurst(this.playerX, 1.4, -0.5, this.coinMatGold, 10);
      }
    }

    if (action === 'left') {
      if (this.lane > 0) {
        this.lane--;
        this.targetX = LANE_POSITIONS[this.lane];
        this.turnTilt = 0.24;
      }
    } else if (action === 'right') {
      if (this.lane < 2) {
        this.lane++;
        this.targetX = LANE_POSITIONS[this.lane];
        this.turnTilt = -0.24;
      }
    } else if (action === 'jump') {
      if (!this.isJumping) {
        this.executeJump();
      } else {
        this.jumpBufferTimer = 0.18;
      }
    } else if (action === 'slide') {
      if (this.isJumping) {
        // Fast-fall slam straight into slide!
        this.velocityY = -28;
        this.jumpBufferTimer = 0;
        this.executeSlide();
      } else {
        this.executeSlide();
      }
    }
  }

  private executeJump(): void {
    this.isJumping = true;
    this.isSliding = false;
    this.slideTimer = 0;
    this.velocityY = JUMP_VELOCITY;
    this.jumpsCount++;
    this.characterRig?.setAnimState('jump');
    this.audio.trigger('jumping');
    this.spawnBurst(this.playerX, 0.12, 0.1, this.dustMat, 5);
  }

  private executeSlide(): void {
    this.isSliding = true;
    this.slideTimer = SLIDE_DURATION;
    this.slidesCount++;
    this.characterRig?.setAnimState('slide');
    this.audio.trigger('sliding');
    this.spawnBurst(this.playerX, 0.15, 0.3, this.dustMat, 6);
  }

  private resetWorldState(): void {
    this.clearDynamicEntities();
    this.lane = 1;
    this.targetX = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.velocityY = 0;
    this.isJumping = false;
    this.jumpBufferTimer = 0;
    this.isSliding = false;
    this.slideTimer = 0;
    this.turnTilt = 0;
    this.bankAngle = 0;
    this.cameraShake = 0;
    this.landingDip = 0;

    this.runSpeed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.coinsCollected = 0;
    this.vehiclesAvoided = 0;
    this.jumpsCount = 0;
    this.slidesCount = 0;
    this.nearMissCount = 0;
    this.powerupsCollected = 0;
    this.turnsHit = 0;
    this.currentZoneIndex = 0;
    this.zoneOffset = 0;
    this.currentZone = ZONE_ORDER[0];
    this.nextSpawnZ = -42;
    this.nextTurnDistance = 140;
    this.lastGroundY = 0;
    this.lastSampledX = 999;
    this.nextMilestoneDist = 200;
    this.newBestTriggered = false;
    this.warningText = null;
    this.warningTimer = 0;
    this.toastText = null;
    this.toastTimer = 0;
    this.turnPrompt = null;
    this.activeTurnArch = null;

    this.powerUpTimers = { magnet: 0, speed: 0, shield: 0, multiplier: 0 };
    this.shieldSphere.visible = false;

    this.playerPivot.position.set(0, 0, 0);
    this.playerPivot.rotation.set(0, 0, 0);

    // Rebuild active environment fresh (never fall back to old station if custom city failed!)
    if (this.selectedCityId !== 'default') {
      this.clearDefaultChunks();
      if (this.customCityTemplate) {
        this.buildCustomCityTiles();
      }
    } else {
      this.clearCustomCity();
      this.buildDefaultChunks();
    }
  }

  private buildInitialWorld(): void {
    if (this.selectedCityId !== 'default') {
      if (this.customCityTemplate) {
        this.buildCustomCityTiles();
      }
      return;
    }
    this.buildDefaultChunks();
  }

  private clearDynamicEntities(): void {
    this.obstacles.forEach((o) => {
      this.scene.remove(o.mesh);
      disposeObstacleGeometries(o.mesh);
    });
    this.obstacles = [];
    this.coins.forEach((c) => this.scene.remove(c.mesh));
    this.coins = [];
    this.powerUps.forEach((p) => this.scene.remove(p.mesh));
    this.powerUps = [];
    this.particles.forEach((pt) => {
      pt.life = pt.maxLife + 1;
      pt.mesh.visible = false;
    });
  }

  private getMultiplier(): number {
    return this.powerUpTimers.multiplier > 0 ? 2 : 1;
  }

  private showToast(text: string, duration = 2.0): void {
    this.toastText = text;
    this.toastTimer = duration;
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    count: number,
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const pt = this.particles[i];
      if (pt.life < pt.maxLife) continue;
      pt.mesh.material = mat;
      pt.mesh.position.set(x, y, z);
      pt.mesh.scale.setScalar(1);
      pt.mesh.visible = true;
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 4.2;
      pt.vx = Math.cos(angle) * spd;
      pt.vy = 1.8 + Math.random() * 4.4;
      pt.vz = Math.sin(angle) * spd;
      pt.life = 0;
      pt.maxLife = 0.34 + Math.random() * 0.22;
      spawned++;
    }
  }

  private spawnWave(z: number): void {
    // When a custom GLB city is active, NEVER spawn old railway trains or wooden crates!
    // Use exclusively city-road-compatible Pakistani vehicles and street barriers.
    const zonePool: ObstacleKind[] = this.customCityTemplate
      ? ['bus', 'truck', 'rickshaw', 'car', 'motorcycle', 'barrier', 'construction', 'overhead']
      : this.currentZone === 'lahore_station'
      ? ['train', 'train', 'crates', 'barrier', 'overhead', 'crates']
      : this.currentZone === 'anarkali_bazaar'
      ? ['rickshaw', 'motorcycle', 'crates', 'overhead', 'barrier', 'rickshaw']
      : this.currentZone === 'lahore_roads'
      ? ['bus', 'truck', 'car', 'rickshaw', 'motorcycle', 'barrier', 'construction', 'overhead']
      : this.currentZone === 'rawalpindi_saddar'
      ? ['bus', 'rickshaw', 'motorcycle', 'car', 'barrier', 'construction', 'overhead']
      : this.currentZone === 'chakwal_bazaar'
      ? ['rickshaw', 'truck', 'motorcycle', 'crates', 'barrier', 'overhead']
      : this.currentZone === 'islamabad_margalla'
      ? ['car', 'bus', 'truck', 'barrier', 'construction', 'overhead']
      : this.currentZone === 'village'
      ? ['truck', 'rickshaw', 'motorcycle', 'crates', 'barrier', 'overhead']
      : ['bus', 'car', 'truck', 'construction', 'barrier', 'overhead'];

    // Challenging high-intensity obstacle generator (always leaves at least 1 fair open lane)
    const numObstacles = Math.random() < 0.68 + Math.min(0.24, this.distance / 1000) ? 2 : 1;
    const laneIndices = [0, 1, 2];
    const chosenLanes: number[] = [];

    for (let i = 0; i < numObstacles; i++) {
      const idx = Math.floor(Math.random() * laneIndices.length);
      chosenLanes.push(laneIndices.splice(idx, 1)[0]);
    }
    const freeLane = laneIndices[0] ?? 1;

    chosenLanes.forEach((laneIdx) => {
      const kind = zonePool[Math.floor(Math.random() * zonePool.length)];
      const built = buildObstacleMesh(kind, this.textures);
      const x = LANE_POSITIONS[laneIdx];
      built.mesh.position.set(x, 0, z);
      this.scene.add(built.mesh);

      const moveSpeed = kind === 'train' ? 13.5 : 0;
      this.obstacles.push({
        kind,
        avoidAction: built.avoidAction,
        isVehicle: built.isVehicle,
        isMoving: built.isMoving,
        moveSpeed,
        mesh: built.mesh,
        lane: laneIdx,
        width: built.width,
        height: built.height,
        length: built.length,
        bottomClearance: built.bottomClearance,
        wheels: built.wheels,
        warned: false,
        passed: false,
        nearMissed: false,
        active: true,
      });
    });

    // Place a readable trail of coins in the free lane (or arching over a barrier!)
    const coinCount = 4 + Math.floor(Math.random() * 3);
    const coinLane = freeLane;
    const cx = LANE_POSITIONS[coinLane];
    for (let i = 0; i < coinCount; i++) {
      const cz = z + 4 - i * 2.25;
      const mesh = buildCoinMesh();
      mesh.position.set(cx, 1.0, cz);
      this.scene.add(mesh);
      this.coins.push({
        mesh,
        lane: coinLane,
        y: 1.0,
        z: cz,
        collected: false,
      });
    }

    // Occasionally spawn a floating Power-Up in an inviting lane
    if (Math.random() < 0.16 && this.powerUps.length < 2) {
      const types: PowerUpType[] = ['magnet', 'speed', 'shield', 'multiplier'];
      const type = types[Math.floor(Math.random() * types.length)];
      const mesh = buildPowerUpMesh(type);
      const pz = z - 8;
      mesh.position.set(cx, 1.25, pz);
      this.scene.add(mesh);
      this.powerUps.push({
        type,
        mesh,
        lane: coinLane,
        z: pz,
        collected: false,
      });
    }
  }

  private updateZoneAtmosphere(dt: number): void {
    if (this.customCityTemplate) {
      // Keep crisp daylight atmosphere & sky dome matched to the imported GLB city
      return;
    }

    const newZoneIdx =
      (Math.floor(this.distance / ZONE_SEGMENT_METERS) + this.zoneOffset) % ZONE_ORDER.length;
    if (newZoneIdx !== this.currentZoneIndex) {
      this.currentZoneIndex = newZoneIdx;
      this.currentZone = ZONE_ORDER[newZoneIdx];
      const meta = ZONES[this.currentZone];
      this.showToast(meta.label, 2.8);
      if (meta.cityCallout) {
        this.audio.notifyEvent(meta.cityCallout);
      } else {
        this.audio.notifyEvent('distance');
      }
    }

    const z = ZONES[this.currentZone];
    const t = Math.min(1, dt * 1.4);
    const skyUniforms = (this.skyDome.material as THREE.ShaderMaterial).uniforms;
    _skyColor.set(z.skyTop);
    skyUniforms.topColor.value.lerp(_skyColor, t);
    _skyColor.set(z.skyHorizon);
    skyUniforms.horizonColor.value.lerp(_skyColor, t);
    _targetFogColor.set(z.fogColor);
    _targetSunColor.set(z.sunColor);
    _targetHemiSky.set(z.hemiSky);
    _targetHemiGround.set(z.hemiGround);

    (this.scene.background as THREE.Color).lerp(_skyColor, t);
    this.fog.color.lerp(_targetFogColor, t);
    this.fog.near = THREE.MathUtils.lerp(this.fog.near, z.fogNear, t);
    this.fog.far = THREE.MathUtils.lerp(this.fog.far, z.fogFar, t);
    this.sunLight.color.lerp(_targetSunColor, t);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, z.sunIntensity, t);
    this.hemiLight.color.lerp(_targetHemiSky, t);
    this.hemiLight.groundColor.lerp(_targetHemiGround, t);
  }

  private triggerCollision(obs: ObstacleInstance): void {
    // Shield absorbs one hit cleanly with burst effect
    if (this.powerUpTimers.shield > 0) {
      this.powerUpTimers.shield = 0;
      this.shieldSphere.visible = false;
      this.cameraShake = 0.42;
      this.spawnBurst(this.playerX, 1.1, obs.mesh.position.z, this.shieldBurstMat, 16);
      this.scene.remove(obs.mesh);
      disposeObstacleGeometries(obs.mesh);
      obs.active = false;
      this.showToast('Shield Saved You!', 1.8);
      this.audio.notifyEvent('near_miss');
      return;
    }

    // End run
    this.mode = 'gameover';
    this.cameraShake = 0.65;
    this.audio.stopMusic();
    this.audio.stopCommentary();
    this.characterRig?.setAnimState('stumble');
    this.audio.trigger('game_over', true);

    const summary: RunSummary = {
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.coinsCollected,
      jumps: this.jumpsCount,
      slides: this.slidesCount,
      vehicles: this.vehiclesAvoided,
      powerups: this.powerupsCollected,
      turns: this.turnsHit,
      nearMisses: this.nearMissCount,
      zoneReached: this.currentZone,
    };
    this.emitHud();
    this.onGameOver(summary);
  }

  private updateGame(dt: number): void {
    // Intense, fast difficulty ramp + punchy Speed Boost
    const targetBaseSpeed = Math.min(MAX_SPEED, BASE_SPEED + this.distance * 0.014);
    const boostAdd = this.powerUpTimers.speed > 0 ? 7.5 : 0;
    this.runSpeed = THREE.MathUtils.damp(this.runSpeed, targetBaseSpeed + boostAdd, 3.0, dt);

    const moveZ = this.runSpeed * dt;
    this.distance += moveZ;
    this.score += moveZ * 0.9 * this.getMultiplier();

    if (!this.newBestTriggered && this.onBestScoreRef() > 0 && this.score > this.onBestScoreRef()) {
      this.newBestTriggered = true;
      this.showToast('NEW HIGH SCORE!', 2.5);
      this.audio.notifyEvent('high_score');
    }

    // Distance milestone commentary (every 200m)
    if (this.distance >= this.nextMilestoneDist) {
      this.nextMilestoneDist += 200;
      this.showToast(`${Math.floor(this.distance)}m Milestone!`, 2.2);
      this.audio.notifyEvent('distance');
    }

    // Update power-up timers
    (['magnet', 'speed', 'shield', 'multiplier'] as PowerUpType[]).forEach((t) => {
      if (this.powerUpTimers[t] > 0) {
        this.powerUpTimers[t] = Math.max(0, this.powerUpTimers[t] - dt);
      }
    });
    this.shieldSphere.visible = this.powerUpTimers.shield > 0;
    if (this.shieldSphere.visible) {
      this.shieldSphere.rotation.y += dt * 1.8;
    }

    // Subtle steady footstep audio cadence + soft ground dust puffs when running
    if (!this.isJumping && !this.isSliding) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.audio.trigger('running');
        this.spawnBurst(this.playerX, Math.max(0.05, this.playerY + 0.04), 0.25, this.dustMat, 1);
        this.footstepTimer = Math.max(0.28, 0.42 - (this.runSpeed - BASE_SPEED) * 0.008);
      }
    }

    // Razor-sharp responsive lane movement for high-speed dodging
    this.playerX = THREE.MathUtils.damp(this.playerX, this.targetX, 16.5, dt);
    this.turnTilt = THREE.MathUtils.damp(this.turnTilt, 0, 9, dt);
    this.bankAngle = THREE.MathUtils.damp(this.bankAngle, 0, 5.5, dt);

    // Ground height collision check (keeps player ON the actual GLB road surface)
    const groundY = this.sampleGroundY(this.playerX, 0);

    // Jump physics
    if (this.isJumping) {
      this.playerY += this.velocityY * dt;
      this.velocityY += GRAVITY * dt;
      if (this.playerY <= groundY) {
        this.playerY = groundY;
        this.velocityY = 0;
        this.isJumping = false;
        this.landingDip = Math.min(0.32, this.landingDip + 0.24);
        this.spawnBurst(this.playerX, groundY + 0.08, 0.1, this.dustMat, 4);
        if (this.jumpBufferTimer > 0) {
          this.jumpBufferTimer = 0;
          this.executeJump();
        } else if (!this.isSliding) {
          this.characterRig?.setAnimState('run');
        }
      }
    } else {
      this.playerY = THREE.MathUtils.damp(this.playerY, groundY, 16, dt);
      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }
    }

    // Slide timer
    if (this.isSliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) {
        this.isSliding = false;
        if (!this.isJumping) {
          this.characterRig?.setAnimState('run');
        }
      }
    }

    this.playerPivot.position.set(this.playerX, this.playerY, 0);
    this.playerPivot.rotation.z = this.turnTilt;

    // Grounded contact shadow follows player horizontally & sits flush on the road surface
    this.playerShadow.position.set(this.playerX, groundY + 0.03, 0);
    const heightAboveGround = Math.max(0, this.playerY - groundY);
    const sScale = Math.max(0.45, 1 - heightAboveGround * 0.14);
    this.playerShadow.scale.set(sScale, sScale, 1);

    this.characterRig?.update(dt, this.runSpeed / BASE_SPEED);
    this.updateZoneAtmosphere(dt);

    // Advance & recycle environment chunks seamlessly (either custom GLB city or built-in Pakistani zones)
    if (this.customCityTemplate && this.customCityTiles.length > 0) {
      const len = this.customCityTemplate.tileLength;
      let minZ = Infinity;
      for (const tile of this.customCityTiles) {
        tile.position.z += moveZ;
        if (tile.position.z < minZ) minZ = tile.position.z;
      }
      this.lastChunkZ = minZ;
      for (const tile of this.customCityTiles) {
        if (tile.position.z > len * 0.95) {
          const newZ = this.lastChunkZ - len;
          tile.position.z = newZ;
          this.lastChunkZ = newZ;
        }
      }
    } else {
      let minZ = Infinity;
      for (const chunk of this.chunks) {
        chunk.group.position.z += moveZ;
        if (chunk.group.position.z < minZ) minZ = chunk.group.position.z;
      }
      this.lastChunkZ = minZ;

      for (let i = 0; i < this.chunks.length; i++) {
        const chunk = this.chunks[i];
        if (chunk.group.position.z > CHUNK_LENGTH * 0.95) {
          this.scene.remove(chunk.group);
          disposeChunkGroup(chunk.group);
          const needTurn = this.distance >= this.nextTurnDistance;
          const dir: 'choice' | undefined = needTurn ? 'choice' : undefined;
          if (needTurn) {
            this.nextTurnDistance = this.distance + 195 + Math.random() * 55;
          }
          const replacement = buildEnvironmentChunk(this.currentZone, this.textures, dir);
          const newZ = this.lastChunkZ - CHUNK_LENGTH;
          replacement.group.position.z = newZ;
          this.scene.add(replacement.group);
          this.chunks[i] = replacement;
          this.lastChunkZ = newZ;
          this.totalChunksBuilt++;

          if (dir) {
            this.activeTurnArch = { z: newZ, direction: dir, resolved: false };
          }
        }
      }
    }

    // Track active 3-way street choice intersection prompt (Left / Straight / Right)
    if (this.activeTurnArch) {
      this.activeTurnArch.z += moveZ;
      if (!this.activeTurnArch.resolved && this.activeTurnArch.z > -40 && this.activeTurnArch.z < 2) {
        this.turnPrompt = {
          direction: this.activeTurnArch.direction,
          label:
            this.activeTurnArch.direction === 'left'
              ? 'Left Street'
              : this.activeTurnArch.direction === 'right'
              ? 'Right Street'
              : 'Left · Straight · Right',
          timeRemaining: Math.max(0, (2 - this.activeTurnArch.z) / this.runSpeed),
        };
      } else {
        if (!this.activeTurnArch.resolved && this.activeTurnArch.z >= 2) {
          this.activeTurnArch.resolved = true;
          this.score += 100 * this.getMultiplier();
          this.showToast('↑ Straight Street +100', 1.4);
        }
        if (this.activeTurnArch.z >= 5) {
          this.activeTurnArch = null;
        }
        this.turnPrompt = null;
      }
    }

    // Spawn upcoming obstacle & coin waves with smoother spacing, keeping street junctions open
    this.nextSpawnZ += moveZ;
    if (this.nextSpawnZ > -92) {
      const nearJunction =
        this.activeTurnArch && Math.abs(this.nextSpawnZ - this.activeTurnArch.z) < 16;
      if (!nearJunction) {
        this.spawnWave(this.nextSpawnZ);
      }
      const spacing = Math.max(
        13.5,
        18.8 - Math.min(4.2, this.distance * 0.005) + (this.runSpeed - BASE_SPEED) * 0.2,
      );
      this.nextSpawnZ -= spacing;
    }

    // Player collision capsule profile
    const playerHalfW = 0.34;
    const playerBottom = this.playerY;
    const playerTop = this.playerY + (this.isSliding ? 0.78 : 1.7);

    // Update obstacles + collision + near miss + train warnings
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (!o.active) {
        this.obstacles.splice(i, 1);
        continue;
      }
      o.mesh.position.z += moveZ + o.moveSpeed * dt;
      if (o.isMoving && o.wheels.length > 0) {
        const spin = (o.moveSpeed * dt) / 0.42;
        for (const w of o.wheels) w.rotation.x += spin;
      }

      const oz = o.mesh.position.z;
      const ox = o.mesh.position.x;

      // Situational audio warnings matched to the exact obstacle ahead (no repetitive front-of-screen text!)
      if (!o.warned && o.kind === 'train' && oz > -62 && oz < -10) {
        o.warned = true;
        this.audio.trigger('train_warning');
        this.audio.notifyEvent('obstacle');
      } else if (!o.warned && oz > -28 && oz < -9 && Math.abs(ox - this.playerX) < 1.25) {
        o.warned = true;
        if (o.avoidAction === 'jump') {
          this.audio.notifyEvent('jump');
        } else if (o.avoidAction === 'slide') {
          this.audio.notifyEvent('slide');
        } else if (o.kind === 'rickshaw') {
          this.audio.notifyEvent('rickshaw');
        } else if (o.isVehicle) {
          this.audio.notifyEvent('obstacle');
        }
      }

      // Check collision (slightly forgiving corners for realistic close calls)
      const zOverlap = Math.abs(oz) < o.length * 0.5 + 0.28;
      const xOverlap = Math.abs(ox - this.playerX) < o.width * 0.5 + playerHalfW - 0.18;
      const yOverlap = playerBottom < o.height - 0.1 && playerTop > o.bottomClearance + 0.06;

      if (zOverlap && xOverlap && yOverlap) {
        this.triggerCollision(o);
        if (this.mode !== 'playing') return;
        continue;
      }

      // Near miss bonus when dodging tightly beside a vehicle!
      if (
        o.isVehicle &&
        !o.nearMissed &&
        zOverlap &&
        Math.abs(ox - this.playerX) < o.width * 0.5 + 1.3 &&
        Math.abs(ox - this.playerX) >= o.width * 0.5 + playerHalfW - 0.14
      ) {
        o.nearMissed = true;
        this.nearMissCount++;
        this.score += 50 * this.getMultiplier();
        this.showToast('Close Call +50', 1.1);
        this.audio.notifyEvent('near_miss');
      }

      // Count avoided vehicles
      if (!o.passed && oz > 2.2) {
        o.passed = true;
        if (o.isVehicle) this.vehiclesAvoided++;
      }

      if (oz > 18) {
        this.scene.remove(o.mesh);
        disposeObstacleGeometries(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Update coins + magnet homing
    const magnetActive = this.powerUpTimers.magnet > 0;
    const bobBase = this.elapsedTime * 5.0;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.z += moveZ;
      c.mesh.rotation.y += dt * 3.4;

      if (magnetActive && c.z > -18 && c.z < 3) {
        c.mesh.position.x = THREE.MathUtils.damp(c.mesh.position.x, this.playerX, 11, dt);
        c.mesh.position.y = THREE.MathUtils.damp(c.mesh.position.y, this.playerY + 1.0, 11, dt);
        c.mesh.position.z = THREE.MathUtils.damp(c.mesh.position.z, 0, 9, dt);
      } else {
        c.mesh.position.z = c.z;
        c.mesh.position.y = c.y + Math.sin(bobBase + i) * 0.1;
      }

      const dx = c.mesh.position.x - this.playerX;
      const dy = c.mesh.position.y - (this.playerY + 0.95);
      const dz = c.mesh.position.z;
      if (dx * dx + dy * dy + dz * dz < (magnetActive ? 2.4 : 1.35)) {
        this.coinsCollected++;
        this.score += 10 * this.getMultiplier();
        this.audio.trigger('coin_collection');
        if (this.coinsCollected % 5 === 0) {
          this.audio.notifyEvent('coin');
        }
        this.spawnBurst(c.mesh.position.x, c.mesh.position.y, c.mesh.position.z, this.coinMatGold, 4);
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
        continue;
      }

      if (c.z > 12) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    // Update power-ups
    const pBobBase = this.elapsedTime * 4.0;
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const p = this.powerUps[i];
      p.z += moveZ;
      p.mesh.position.z = p.z;
      p.mesh.position.y = 1.25 + Math.sin(pBobBase + i) * 0.18;
      p.mesh.rotation.y += dt * 2.2;

      const dx = p.mesh.position.x - this.playerX;
      const dy = p.mesh.position.y - (this.playerY + 0.95);
      const dz = p.mesh.position.z;
      if (dx * dx + dy * dy + dz * dz < 1.85) {
        this.powerUpTimers[p.type] = this.powerUpDurations[p.type];
        this.powerupsCollected++;
        if (p.type === 'speed') {
          this.audio.trigger('speed_boost', true);
          this.audio.notifyEvent('speed_boost');
        } else {
          this.audio.trigger('powerup_collection', true);
          this.audio.notifyEvent('coin');
        }
        const label =
          p.type === 'magnet'
            ? 'Magnet Active!'
            : p.type === 'speed'
            ? 'Speed Boost!'
            : p.type === 'shield'
            ? 'Shield Active!'
            : '2x Score Multiplier!';
        this.showToast(label, 2.0);
        this.spawnBurst(p.mesh.position.x, p.mesh.position.y, 0, this.coinMatGold, 8);
        this.scene.remove(p.mesh);
        this.powerUps.splice(i, 1);
        continue;
      }

      if (p.z > 12) {
        this.scene.remove(p.mesh);
        this.powerUps.splice(i, 1);
      }
    }

    // Update pooled particles (zero GC allocations)
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (pt.life >= pt.maxLife) continue;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.mesh.visible = false;
        continue;
      }
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += (pt.vz + moveZ * 0.25) * dt;
      pt.vy -= 14 * dt;
      const s = 1 - pt.life / pt.maxLife;
      pt.mesh.scale.setScalar(s);
    }

    // Warnings & toast timers
    if (this.warningTimer > 0) {
      this.warningTimer -= dt;
      if (this.warningTimer <= 0) this.warningText = null;
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }

    // Tight, close third-person chase camera framing the character cleanly
    const speedBump = Math.min(4.5, (this.runSpeed - BASE_SPEED) * 0.35);
    const baseFov = this.customCityTemplate ? 56 : 54;
    const targetFov = this.powerUpTimers.speed > 0 ? baseFov + 7 : baseFov + speedBump;
    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.04) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.9);
    this.landingDip = THREE.MathUtils.damp(this.landingDip, 0, 10.5, dt);
    const sx = (Math.random() - 0.5) * this.cameraShake * 0.38;
    const sy = (Math.random() - 0.5) * this.cameraShake * 0.38;

    const slideCamDrop = this.isSliding ? 0.24 : 0;
    const camY = (this.customCityTemplate ? 2.95 : 2.65) + this.playerY * 0.32 - this.landingDip - slideCamDrop;
    const camZ = this.customCityTemplate ? 5.65 : 5.15;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.playerX * 0.78, 8.5, dt) + sx;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, camY, 8.0, dt) + sy;
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, camZ, 6.0, dt);
    _tmpVec.set(
      this.playerX * 0.56,
      (this.customCityTemplate ? 1.45 : 1.35) + this.playerY * 0.22,
      this.customCityTemplate ? -11.5 : -9.5,
    );
    this.camera.lookAt(_tmpVec);
    this.camera.rotation.z += this.bankAngle;
  }

  private updateMenuScene(dt: number): void {
    this.menuOrbitAngle += dt * 0.18;
    this.characterRig?.update(dt, 1);
    const cx = Math.sin(this.menuOrbitAngle) * (this.customCityTemplate ? 1.35 : 0.95);
    this.camera.position.set(
      cx,
      this.customCityTemplate ? 2.25 : 1.92,
      this.customCityTemplate ? 4.55 : 3.85,
    );
    this.camera.lookAt(0, this.customCityTemplate ? 1.2 : 1.08, this.customCityTemplate ? -2.2 : -0.4);
    const menuFov = this.customCityTemplate ? 52 : 48;
    if (Math.abs(this.camera.fov - menuFov) > 0.04) {
      this.camera.fov = menuFov;
      this.camera.updateProjectionMatrix();
    }
    const gY = this.sampleGroundY(0, 0);
    this.playerPivot.position.set(0, gY, 0);
    this.playerPivot.rotation.set(0, Math.PI, 0); // Face camera heroically on main menu!
    this.playerShadow.position.set(0, gY + 0.03, 0);
  }

  private emitHud(): void {
    const activePowerUps: ActivePowerUp[] = (['magnet', 'speed', 'shield', 'multiplier'] as PowerUpType[])
      .filter((t) => this.powerUpTimers[t] > 0)
      .map((t) => ({
        type: t,
        remaining: this.powerUpTimers[t],
        duration: this.powerUpDurations[t],
      }));

    const zMeta = ZONES[this.currentZone];
    this.onHudUpdate({
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.coinsCollected,
      speedKmh: Math.round(this.runSpeed * 2.15),
      zone: this.currentZone,
      zoneLabel: this.customCityTemplate ? this.customCityTemplate.meta.name : zMeta.label,
      zoneUrdu: this.customCityTemplate ? '' : zMeta.urdu,
      multiplier: this.getMultiplier(),
      vehiclesAvoided: this.vehiclesAvoided,
      jumpsCount: this.jumpsCount,
      slidesCount: this.slidesCount,
      nearMissCount: this.nearMissCount,
      powerupsCollected: this.powerupsCollected,
      turnsHit: this.turnsHit,
      activePowerUps,
      warningText: this.warningText,
      turnPrompt: this.turnPrompt,
      toastText: this.toastText,
      dialogueSubtitle: this.audio.getCurrentSubtitle(),
      isNewBest: this.newBestTriggered,
      hasShield: this.powerUpTimers.shield > 0,
    });
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.035, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsedTime += dt;

    // Gentle cloud drift in sky dome
    const skyUniforms = (this.skyDome.material as THREE.ShaderMaterial).uniforms;
    if (skyUniforms?.uTime) {
      skyUniforms.uTime.value = this.elapsedTime;
    }

    if (this.mode === 'playing') {
      this.updateGame(dt);
      this.hudThrottle += dt;
      if (this.hudThrottle >= 0.1) {
        this.hudThrottle = 0;
        this.emitHud();
      }
    } else if (this.mode === 'menu') {
      this.updateMenuScene(dt);
    } else if (this.mode === 'gameover') {
      this.characterRig?.update(dt, 0.5);
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
    }

    // Gentle drifting winter snowfall across both lobby and gameplay
    if (this.snowPoints && this.snowPositions && this.snowSeeds) {
      const forwardPush = this.mode === 'playing' ? this.runSpeed * 0.42 : 0.8;
      const t = this.elapsedTime;
      const arr = this.snowPositions;
      const seeds = this.snowSeeds;
      for (let i = 0; i < seeds.length; i++) {
        const idx = i * 3;
        const s = seeds[i];
        arr[idx] += Math.sin(t * 1.1 + s) * 0.45 * dt;
        arr[idx + 1] -= (1.55 + (s % 1.1)) * dt;
        arr[idx + 2] += forwardPush * dt;
        if (arr[idx + 1] < 0.05 || arr[idx + 2] > 10) {
          arr[idx] = (Math.random() - 0.5) * 34;
          arr[idx + 1] = 12.5 + Math.random() * 2.5;
          arr[idx + 2] = -Math.random() * 44;
        }
      }
      (this.snowPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush?.();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync?.(sync);
          return;
        }
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync?.(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.characterRig?.dispose();
    this.clearDefaultChunks();
    this.clearCustomCity();
    this.clearDynamicEntities();
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    if (this.snowPoints) {
      this.scene.remove(this.snowPoints);
      this.snowPoints.geometry.dispose();
      (this.snowPoints.material as THREE.Material).dispose();
      this.snowPoints = null;
    }
    this.textures.dispose();
    this.particleGeo.dispose();
    this.coinMatGold.dispose();
    this.dustMat.dispose();
    this.shieldBurstMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

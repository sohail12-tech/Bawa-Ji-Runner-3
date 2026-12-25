import {
  AudioEventKey,
  CharacterId,
  CustomCityMeta,
  HighScoreEntry,
  MISSION_DEFS,
  MissionProgress,
  SavedData,
  ZoneId,
} from './types';

const STORAGE_KEY = 'bawaji_runner_save_v1';
const DB_NAME = 'bawaji_runner_assets_v1';
const DB_VERSION = 2;
const STORE_MODELS = 'character_models';
const STORE_AUDIO = 'audio_overrides';
const STORE_CITIES = 'city_models';

const DEFAULT_SAVE: SavedData = {
  coins: 0,
  bestScore: 0,
  bestDistance: 0,
  totalRuns: 0,
  selectedCharacter: 'zain',
  selectedCityId: 'default',
  soundVolume: 0.85,
  musicVolume: 0.4,
  voiceVolume: 0.95,
  muted: false,
  showTouchControls: false,
  controlsUserSet: false,
  tutorialCompleted: false,
  missions: {},
  highScores: [],
  claimedRewardDays: [],
  lastClaimDate: null,
  totalLifetimeCoins: 0,
  totalLifetimeDistance: 0,
  totalLifetimeJumps: 0,
  totalLifetimeVehicles: 0,
  totalLifetimePowerups: 0,
  totalLifetimeTurns: 0,
  totalLifetimeNearMisses: 0,
};

export function loadSaveData(): SavedData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SavedData>;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      // Keep on-screen buttons hidden unless player explicitly turned them on in Settings
      showTouchControls: parsed.controlsUserSet ? Boolean(parsed.showTouchControls) : false,
      tutorialCompleted: Boolean(parsed.tutorialCompleted || (parsed.totalRuns ?? 0) > 0),
      missions: parsed.missions || {},
      highScores: Array.isArray(parsed.highScores) ? parsed.highScores : [],
      claimedRewardDays: Array.isArray(parsed.claimedRewardDays)
        ? parsed.claimedRewardDays
        : [],
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSaveData(data: SavedData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota or private browsing fallback
  }
}

export function getMissionList(save: SavedData): MissionProgress[] {
  return MISSION_DEFS.map((def) => {
    const entry = save.missions[def.id];
    let computedProgress = entry?.progress ?? 0;
    if (def.metric === 'coins') {
      computedProgress = Math.max(computedProgress, save.totalLifetimeCoins);
    } else if (def.metric === 'distance') {
      computedProgress = Math.max(computedProgress, Math.floor(save.totalLifetimeDistance));
    } else if (def.metric === 'jumps') {
      computedProgress = Math.max(computedProgress, save.totalLifetimeJumps);
    } else if (def.metric === 'vehicles') {
      computedProgress = Math.max(computedProgress, save.totalLifetimeVehicles);
    } else if (def.metric === 'best_run_distance') {
      computedProgress = Math.max(computedProgress, Math.floor(save.bestDistance));
    } else if (def.metric === 'powerups') {
      computedProgress = Math.max(computedProgress, save.totalLifetimePowerups);
    } else if (def.metric === 'turns') {
      computedProgress = Math.max(computedProgress, save.totalLifetimeTurns);
    } else if (def.metric === 'near_misses') {
      computedProgress = Math.max(computedProgress, save.totalLifetimeNearMisses);
    }
    return {
      ...def,
      progress: Math.min(def.target, computedProgress),
      claimed: entry?.claimed ?? false,
    };
  });
}

export function recordRunResult(
  save: SavedData,
  result: {
    score: number;
    distance: number;
    coins: number;
    jumps: number;
    vehicles: number;
    powerups: number;
    turns: number;
    nearMisses: number;
    characterId: CharacterId;
    zoneReached: ZoneId;
  },
): { updated: SavedData; isNewBest: boolean } {
  const isNewBest = result.score > save.bestScore;
  const entry: HighScoreEntry = {
    score: result.score,
    distance: Math.floor(result.distance),
    coins: result.coins,
    characterId: result.characterId,
    zoneReached: result.zoneReached,
    date: new Date().toLocaleDateString('en-PK', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
  };

  const highScores = [...save.highScores, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  const updated: SavedData = {
    ...save,
    coins: save.coins + result.coins,
    bestScore: Math.max(save.bestScore, result.score),
    bestDistance: Math.max(save.bestDistance, Math.floor(result.distance)),
    totalRuns: save.totalRuns + 1,
    totalLifetimeCoins: save.totalLifetimeCoins + result.coins,
    totalLifetimeDistance: save.totalLifetimeDistance + result.distance,
    totalLifetimeJumps: save.totalLifetimeJumps + result.jumps,
    totalLifetimeVehicles: save.totalLifetimeVehicles + result.vehicles,
    totalLifetimePowerups: save.totalLifetimePowerups + result.powerups,
    totalLifetimeTurns: save.totalLifetimeTurns + result.turns,
    totalLifetimeNearMisses: save.totalLifetimeNearMisses + result.nearMisses,
    highScores,
  };
  persistSaveData(updated);
  return { updated, isNewBest };
}

// IndexedDB helpers for persisting user-uploaded GLB models & custom voice recordings
function openAssetDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MODELS)) {
        db.createObjectStore(STORE_MODELS);
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO);
      }
      if (!db.objectStoreNames.contains(STORE_CITIES)) {
        db.createObjectStore(STORE_CITIES);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export interface StoredModelRecord {
  fileName: string;
  buffer: ArrayBuffer;
  updatedAt: number;
}

export async function saveCharacterModel(
  characterId: CharacterId,
  fileName: string,
  buffer: ArrayBuffer,
): Promise<void> {
  const db = await openAssetDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MODELS, 'readwrite');
    tx.objectStore(STORE_MODELS).put({ fileName, buffer, updatedAt: Date.now() }, characterId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadCharacterModelRecord(
  characterId: CharacterId,
): Promise<StoredModelRecord | null> {
  try {
    const db = await openAssetDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_MODELS, 'readonly');
      const req = tx.objectStore(STORE_MODELS).get(characterId);
      req.onsuccess = () => resolve((req.result as StoredModelRecord) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deleteCharacterModel(characterId: CharacterId): Promise<void> {
  const db = await openAssetDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MODELS, 'readwrite');
    tx.objectStore(STORE_MODELS).delete(characterId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface StoredAudioRecord {
  fileName: string;
  blob: Blob;
  updatedAt: number;
}

export async function saveAudioOverride(
  eventKey: AudioEventKey,
  fileName: string,
  blob: Blob,
): Promise<void> {
  const db = await openAssetDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    tx.objectStore(STORE_AUDIO).put({ fileName, blob, updatedAt: Date.now() }, eventKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAllAudioOverrides(): Promise<
  Partial<Record<AudioEventKey, StoredAudioRecord>>
> {
  try {
    const db = await openAssetDB();
    return new Promise((resolve) => {
      const out: Partial<Record<AudioEventKey, StoredAudioRecord>> = {};
      const tx = db.transaction(STORE_AUDIO, 'readonly');
      const store = tx.objectStore(STORE_AUDIO);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          out[cursor.key as AudioEventKey] = cursor.value as StoredAudioRecord;
          cursor.continue();
        } else {
          resolve(out);
        }
      };
      req.onerror = () => resolve(out);
    });
  } catch {
    return {};
  }
}

export async function deleteAudioOverride(eventKey: AudioEventKey): Promise<void> {
  const db = await openAssetDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    tx.objectStore(STORE_AUDIO).delete(eventKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface StoredCityRecord {
  id: string;
  meta: CustomCityMeta;
  buffer: ArrayBuffer;
}

export async function saveCityModel(record: StoredCityRecord): Promise<void> {
  const db = await openAssetDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CITIES, 'readwrite');
    tx.objectStore(STORE_CITIES).put(record, record.id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAllCityModelsMeta(): Promise<CustomCityMeta[]> {
  try {
    const db = await openAssetDB();
    return new Promise((resolve) => {
      const list: CustomCityMeta[] = [];
      const tx = db.transaction(STORE_CITIES, 'readonly');
      const req = tx.objectStore(STORE_CITIES).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const val = cursor.value as StoredCityRecord;
          if (val && val.meta) list.push(val.meta);
          cursor.continue();
        } else {
          list.sort((a, b) => b.importedAt - a.importedAt);
          resolve(list);
        }
      };
      req.onerror = () => resolve(list);
    });
  } catch {
    return [];
  }
}

export async function loadCityModelRecord(id: string): Promise<StoredCityRecord | null> {
  try {
    const db = await openAssetDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_CITIES, 'readonly');
      const req = tx.objectStore(STORE_CITIES).get(id);
      req.onsuccess = () => resolve((req.result as StoredCityRecord) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deleteCityModel(id: string): Promise<void> {
  const db = await openAssetDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CITIES, 'readwrite');
    tx.objectStore(STORE_CITIES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateCityModelMeta(
  id: string,
  patch: Partial<CustomCityMeta>,
): Promise<CustomCityMeta | null> {
  const existing = await loadCityModelRecord(id);
  if (!existing) return null;
  const updated: StoredCityRecord = {
    ...existing,
    meta: { ...existing.meta, ...patch },
  };
  await saveCityModel(updated);
  return updated.meta;
}

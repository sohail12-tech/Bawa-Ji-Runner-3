export type GameScreen =
  | 'splash'
  | 'menu'
  | 'playing'
  | 'paused'
  | 'gameover';

export type ModalType =
  | 'none'
  | 'characters'
  | 'cities'
  | 'missions'
  | 'highscores'
  | 'rewards'
  | 'settings'
  | 'download';

export type ZoneId =
  | 'lahore_station'
  | 'anarkali_bazaar'
  | 'lahore_roads'
  | 'rawalpindi_saddar'
  | 'village'
  | 'chakwal_bazaar'
  | 'islamabad_margalla'
  | 'mountains';

export type PowerUpType = 'magnet' | 'speed' | 'shield' | 'multiplier';

export type CharacterId = 'zain' | 'ayesha' | 'tariq' | 'bawaji';

export type CharacterAnimState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'slide'
  | 'turn_left'
  | 'turn_right'
  | 'stumble'
  | 'victory';

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  title: string;
  city: string;
  accentColor: string;
  outfitSummary: string;
}

export interface ModelInspection {
  source: 'builtin' | 'glb';
  fileName?: string;
  hasSkeleton: boolean;
  boneCount: number;
  meshCount: number;
  materialCount: number;
  animationClips: string[];
  animationMode: 'clips' | 'procedural_bones' | 'body_fallback';
  detectedHeight: number;
  normalizedScale: number;
  notes: string;
}

export interface CustomCityMeta {
  id: string;
  name: string;
  fileName: string;
  sizeBytes: number;
  meshCount: number;
  materialCount: number;
  textureCount: number;
  detectedWidth: number;
  detectedHeight: number;
  detectedLength: number;
  importedAt: number;
  rotationYDeg?: number;
  scaleMultiplier?: number;
  corridorClear?: boolean;
  roadAligned?: boolean;
}

export type AudioEventKey =
  | 'game_intro'
  | 'game_start'
  | 'running'
  | 'running_shout'
  | 'jumping'
  | 'jump_warning'
  | 'sliding'
  | 'slide_warning'
  | 'coin_collection'
  | 'train_warning'
  | 'obstacle_warning'
  | 'near_miss'
  | 'powerup_collection'
  | 'speed_boost'
  | 'game_over'
  | 'new_high_score'
  | 'level_completion'
  | 'zone_pindi'
  | 'zone_lahore'
  | 'zone_chakwal'
  | 'chakwal_rewari'
  | 'subscribe_husain';

export interface AudioSlotDefinition {
  key: AudioEventKey;
  label: string;
  category: 'voice' | 'action' | 'warning' | 'zone';
  priority: number; // Higher overrides lower
  cooldownMs: number;
  defaultFile?: string;
  transcript?: string;
  hasSfxFallback: boolean;
}

export interface MissionProgress {
  id: string;
  title: string;
  description: string;
  metric: 'coins' | 'distance' | 'jumps' | 'vehicles' | 'best_run_distance' | 'powerups' | 'turns' | 'near_misses';
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
}

export interface HighScoreEntry {
  score: number;
  distance: number;
  coins: number;
  characterId: CharacterId;
  zoneReached: ZoneId;
  date: string;
}

export interface RewardDay {
  day: number;
  coins: number;
  label: string;
}

export interface ActivePowerUp {
  type: PowerUpType;
  remaining: number;
  duration: number;
}

export interface TurnPrompt {
  direction: 'left' | 'right' | 'choice';
  label: string;
  timeRemaining: number;
}

export interface RunHudState {
  score: number;
  distance: number;
  coins: number;
  speedKmh: number;
  zone: ZoneId;
  zoneLabel: string;
  zoneUrdu: string;
  multiplier: number;
  vehiclesAvoided: number;
  jumpsCount: number;
  slidesCount: number;
  nearMissCount: number;
  powerupsCollected: number;
  turnsHit: number;
  activePowerUps: ActivePowerUp[];
  warningText: string | null;
  turnPrompt: TurnPrompt | null;
  toastText: string | null;
  dialogueSubtitle: { clipId: string; text: string; isRtl: boolean } | null;
  isNewBest: boolean;
  hasShield: boolean;
}

export interface SavedData {
  coins: number;
  bestScore: number;
  bestDistance: number;
  totalRuns: number;
  selectedCharacter: CharacterId;
  selectedCityId: string;
  soundVolume: number;
  musicVolume: number;
  voiceVolume: number;
  muted: boolean;
  showTouchControls: boolean;
  controlsUserSet?: boolean;
  tutorialCompleted?: boolean;
  missions: Record<string, { progress: number; claimed: boolean }>;
  highScores: HighScoreEntry[];
  claimedRewardDays: number[];
  lastClaimDate: string | null;
  totalLifetimeCoins: number;
  totalLifetimeDistance: number;
  totalLifetimeJumps: number;
  totalLifetimeVehicles: number;
  totalLifetimePowerups: number;
  totalLifetimeTurns: number;
  totalLifetimeNearMisses: number;
}

export interface ZoneMeta {
  id: ZoneId;
  label: string;
  urdu: string;
  cityCallout?: 'zone_lahore' | 'zone_pindi' | 'zone_chakwal';
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  ambientHint: string;
}

export const CHARACTERS: CharacterConfig[] = [
  {
    id: 'zain',
    name: 'Zain',
    title: 'Lahore Street Runner',
    city: 'Lahore',
    accentColor: '#16985E',
    outfitSummary: 'Navy kurta, emerald-gold waistcoat, Lahore cap, joggers',
  },
  {
    id: 'ayesha',
    name: 'Ayesha',
    title: 'Anarkali Sprinter',
    city: 'Lahore',
    accentColor: '#0E9F8E',
    outfitSummary: 'Teal embroidered shalwar kameez, flowing gold-trim dupatta',
  },
  {
    id: 'tariq',
    name: 'Tariq',
    title: 'Pindi Highway Rider',
    city: 'Rawalpindi',
    accentColor: '#D93829',
    outfitSummary: 'Crimson bomber jacket, charcoal kameez, shades, rugged boots',
  },
  {
    id: 'bawaji',
    name: 'Bawaji',
    title: 'Chakwal Legend',
    city: 'Chakwal',
    accentColor: '#F5A623',
    outfitSummary: 'Ivory shalwar kameez, golden pagri, dark waistcoat, chappals',
  },
];

export const ZONES: Record<ZoneId, ZoneMeta> = {
  lahore_station: {
    id: 'lahore_station',
    label: 'Lahore Railway Station',
    urdu: 'لاہور ریلوے سٹیشن',
    cityCallout: 'zone_lahore',
    skyTop: '#2E6FA3',
    skyHorizon: '#F1C284',
    fogColor: '#E5BD8A',
    fogNear: 48,
    fogFar: 175,
    sunColor: '#FFE1A8',
    sunIntensity: 2.2,
    hemiSky: '#87CEFA',
    hemiGround: '#7C5D43',
    ambientHint: 'Watch for express trains on active tracks',
  },
  anarkali_bazaar: {
    id: 'anarkali_bazaar',
    label: 'Anarkali Bazaar',
    urdu: 'انارکلی بازار',
    cityCallout: 'zone_lahore',
    skyTop: '#1F3B5C',
    skyHorizon: '#E88B4E',
    fogColor: '#D47F4C',
    fogNear: 42,
    fogFar: 155,
    sunColor: '#FFB870',
    sunIntensity: 1.9,
    hemiSky: '#7898C6',
    hemiGround: '#73442F',
    ambientHint: 'Lanterns, stalls & Mughal arches',
  },
  lahore_roads: {
    id: 'lahore_roads',
    label: 'Lahore City Roads',
    urdu: 'لاہور شاہراہ',
    cityCallout: 'zone_pindi',
    skyTop: '#2472B8',
    skyHorizon: '#C8DFF2',
    fogColor: '#C9DFEF',
    fogNear: 52,
    fogFar: 185,
    sunColor: '#FFF0CE',
    sunIntensity: 2.3,
    hemiSky: '#A3D5FF',
    hemiGround: '#6E6B64',
    ambientHint: 'Buses, rickshaws & city boulevards',
  },
  village: {
    id: 'village',
    label: 'Pakistani Village',
    urdu: 'پاکستانی گاؤں',
    cityCallout: 'zone_chakwal',
    skyTop: '#3588C4',
    skyHorizon: '#DCEBBE',
    fogColor: '#D3E3B8',
    fogNear: 52,
    fogFar: 190,
    sunColor: '#FFF3C4',
    sunIntensity: 2.35,
    hemiSky: '#B3E5FC',
    hemiGround: '#5A7835',
    ambientHint: 'Green mustard fields & water canals',
  },
  rawalpindi_saddar: {
    id: 'rawalpindi_saddar',
    label: 'Rawalpindi Saddar',
    urdu: 'راولپنڈی صدر',
    cityCallout: 'zone_pindi',
    skyTop: '#214263',
    skyHorizon: '#EFA66B',
    fogColor: '#DE9C6A',
    fogNear: 48,
    fogFar: 175,
    sunColor: '#FFD190',
    sunIntensity: 2.15,
    hemiSky: '#98BFE0',
    hemiGround: '#6B4E3B',
    ambientHint: 'Metro pillars, glowing shops & busy Pindi avenue',
  },
  chakwal_bazaar: {
    id: 'chakwal_bazaar',
    label: 'Chakwal Bazaar',
    urdu: 'چکوال بازار',
    cityCallout: 'zone_chakwal',
    skyTop: '#2A6FA8',
    skyHorizon: '#F4D5A1',
    fogColor: '#E5C694',
    fogNear: 48,
    fogFar: 180,
    sunColor: '#FFE5B2',
    sunIntensity: 2.28,
    hemiSky: '#A8D2F0',
    hemiGround: '#8A6744',
    ambientHint: 'Salt Range sandstone town & Pehlwan Rewari shops',
  },
  islamabad_margalla: {
    id: 'islamabad_margalla',
    label: 'Margalla Drive',
    urdu: 'اسلام آباد مارگلہ',
    cityCallout: 'zone_pindi',
    skyTop: '#1F68A8',
    skyHorizon: '#C6E8F0',
    fogColor: '#BCE0E8',
    fogNear: 56,
    fogFar: 215,
    sunColor: '#FFF6DE',
    sunIntensity: 2.4,
    hemiSky: '#AEE4FF',
    hemiGround: '#3E6E4E',
    ambientHint: 'Wide green boulevard beneath the Margalla Hills',
  },
  mountains: {
    id: 'mountains',
    label: 'Northern Mountain Roads',
    urdu: 'شمالی پہاڑی سڑکیں',
    cityCallout: 'zone_pindi',
    skyTop: '#1C5B9E',
    skyHorizon: '#CBE4F5',
    fogColor: '#C1DCF0',
    fogNear: 58,
    fogFar: 220,
    sunColor: '#FFF5DB',
    sunIntensity: 2.4,
    hemiSky: '#AEDDFF',
    hemiGround: '#4A6852',
    ambientHint: 'High bridges, peaks & valley air',
  },
};

export const ZONE_ORDER: ZoneId[] = [
  'lahore_station',
  'anarkali_bazaar',
  'lahore_roads',
  'rawalpindi_saddar',
  'village',
  'chakwal_bazaar',
  'islamabad_margalla',
  'mountains',
];

export const REWARD_DAYS: RewardDay[] = [
  { day: 1, coins: 100, label: 'Day 1 Welcome' },
  { day: 2, coins: 150, label: 'Day 2 Chai Bonus' },
  { day: 3, coins: 225, label: 'Day 3 Rickshaw Fare' },
  { day: 4, coins: 300, label: 'Day 4 Bazaar Haul' },
  { day: 5, coins: 400, label: 'Day 5 Express Pass' },
  { day: 6, coins: 500, label: 'Day 6 Mountain Bonus' },
  { day: 7, coins: 800, label: 'Day 7 Bawaji Jackpot' },
];

export const MISSION_DEFS: Omit<MissionProgress, 'progress' | 'claimed'>[] = [
  {
    id: 'collect_100_coins',
    title: 'Collect 100 Coins',
    description: 'Gather coins along the roads and tracks.',
    metric: 'coins',
    target: 100,
    rewardCoins: 150,
  },
  {
    id: 'run_500m',
    title: 'Run 500 Meters',
    description: 'Cover a combined distance of 500 meters.',
    metric: 'distance',
    target: 500,
    rewardCoins: 200,
  },
  {
    id: 'jump_20_obstacles',
    title: 'Jump 20 Obstacles',
    description: 'Leap over barriers, crates, and roadblocks.',
    metric: 'jumps',
    target: 20,
    rewardCoins: 175,
  },
  {
    id: 'avoid_15_vehicles',
    title: 'Avoid 15 Vehicles',
    description: 'Dodge buses, rickshaws, cars, bikes, and trains.',
    metric: 'vehicles',
    target: 15,
    rewardCoins: 200,
  },
  {
    id: 'long_run_800m',
    title: 'Long Distance Run',
    description: 'Reach 800 meters in a single run.',
    metric: 'best_run_distance',
    target: 800,
    rewardCoins: 350,
  },
  {
    id: 'grab_5_powerups',
    title: 'Grab 5 Power-Ups',
    description: 'Pick up magnets, shields, boosts, or 2x stars.',
    metric: 'powerups',
    target: 5,
    rewardCoins: 250,
  },
  {
    id: 'near_miss_10',
    title: '10 Close Calls',
    description: 'Brush past vehicles for near-miss bonuses.',
    metric: 'near_misses',
    target: 10,
    rewardCoins: 300,
  },
  {
    id: 'collect_500_coins',
    title: 'Bazaar Tycoon',
    description: 'Collect 500 total coins across runs.',
    metric: 'coins',
    target: 500,
    rewardCoins: 500,
  },
];

export const AUDIO_SLOTS: AudioSlotDefinition[] = [
  {
    key: 'game_start',
    label: 'Run Start Shout',
    category: 'voice',
    priority: 8,
    cooldownMs: 3000,
    defaultFile: '/assets/audio/bhag_run.mp3',
    transcript: 'Run, Phajje, run!',
    hasSfxFallback: false,
  },
  {
    key: 'game_intro',
    label: 'Catchphrase Intro',
    category: 'voice',
    priority: 7,
    cooldownMs: 12000,
    defaultFile: '/assets/audio/phajje_don.mp3',
    transcript: "Catching Phajje isn't just hard — it's impossible!",
    hasSfxFallback: false,
  },
  {
    key: 'running_shout',
    label: 'Running Commentary',
    category: 'voice',
    priority: 5,
    cooldownMs: 16000,
    defaultFile: '/assets/audio/phajje_jaldi.mp3',
    transcript: 'Phajje, are you in a hurry?',
    hasSfxFallback: false,
  },
  {
    key: 'jumping',
    label: 'Jump Cheer',
    category: 'action',
    priority: 3,
    cooldownMs: 1800,
    defaultFile: '/assets/audio/cheer_yahoo.mp3',
    transcript: 'Yahoo!',
    hasSfxFallback: true,
  },
  {
    key: 'sliding',
    label: 'Sliding',
    category: 'action',
    priority: 2,
    cooldownMs: 1200,
    hasSfxFallback: true,
  },
  {
    key: 'running',
    label: 'Running Footsteps',
    category: 'action',
    priority: 1,
    cooldownMs: 350,
    hasSfxFallback: true,
  },
  {
    key: 'coin_collection',
    label: 'Coin Collection',
    category: 'action',
    priority: 1,
    cooldownMs: 80,
    hasSfxFallback: true,
  },
  {
    key: 'obstacle_warning',
    label: 'Rickshaw / Traffic Warning',
    category: 'warning',
    priority: 9,
    cooldownMs: 8000,
    defaultFile: '/assets/audio/rickshaw_side.mp3',
    transcript: 'Move the rickshaw aside, buddy!',
    hasSfxFallback: true,
  },
  {
    key: 'train_warning',
    label: 'Train Warning',
    category: 'warning',
    priority: 10,
    cooldownMs: 7000,
    defaultFile: '/assets/audio/rickshaw_side.mp3',
    transcript: 'Move the rickshaw aside, buddy!',
    hasSfxFallback: true,
  },
  {
    key: 'near_miss',
    label: 'Close Call Reaction',
    category: 'action',
    priority: 5,
    cooldownMs: 6500,
    defaultFile: '/assets/audio/cheer_yeah.mp3',
    transcript: 'Yeah!',
    hasSfxFallback: true,
  },
  {
    key: 'powerup_collection',
    label: 'Power-Up Cheer',
    category: 'voice',
    priority: 7,
    cooldownMs: 4500,
    defaultFile: '/assets/audio/cheer_yahoo.mp3',
    transcript: 'Yahoo!',
    hasSfxFallback: true,
  },
  {
    key: 'speed_boost',
    label: 'Speed Boost',
    category: 'voice',
    priority: 8,
    cooldownMs: 4500,
    defaultFile: '/assets/audio/bhag_run.mp3',
    transcript: 'Run, Phajje, run!',
    hasSfxFallback: true,
  },
  {
    key: 'new_high_score',
    label: 'New High Score',
    category: 'voice',
    priority: 10,
    cooldownMs: 5000,
    defaultFile: '/assets/audio/pura_bhai.mp3',
    transcript: 'Total legend, brother!',
    hasSfxFallback: true,
  },
  {
    key: 'game_over',
    label: 'Game Over',
    category: 'voice',
    priority: 10,
    cooldownMs: 1500,
    defaultFile: '/assets/audio/pura_bhai.mp3',
    transcript: 'Total legend, brother!',
    hasSfxFallback: true,
  },
  {
    key: 'zone_lahore',
    label: 'Zone Callout: Lahore',
    category: 'zone',
    priority: 7,
    cooldownMs: 14000,
    defaultFile: '/assets/audio/zone_lahore.mp3',
    transcript: 'Bawaji, this is Lahore!',
    hasSfxFallback: false,
  },
  {
    key: 'zone_pindi',
    label: 'Zone Callout: Pindi',
    category: 'zone',
    priority: 7,
    cooldownMs: 14000,
    defaultFile: '/assets/audio/zone_pindi.mp3',
    transcript: 'Bawaji, this is Pindi!',
    hasSfxFallback: false,
  },
  {
    key: 'zone_chakwal',
    label: 'Zone Callout: Chakwal',
    category: 'zone',
    priority: 7,
    cooldownMs: 14000,
    defaultFile: '/assets/audio/zone_chakwal.mp3',
    transcript: 'Forget everyone else, Bawaji, this is Chakwal!',
    hasSfxFallback: false,
  },
  {
    key: 'level_completion',
    label: 'Chakwal Pride Line',
    category: 'zone',
    priority: 8,
    cooldownMs: 14000,
    defaultFile: '/assets/audio/chakwal_foji.mp3',
    transcript: "From Chakwal and not in the army? That's impossible!",
    hasSfxFallback: false,
  },
  {
    key: 'chakwal_rewari',
    label: 'Pehlwan Rewari Reply',
    category: 'zone',
    priority: 7,
    cooldownMs: 12000,
    defaultFile: '/assets/audio/chakwal_rewari.mp3',
    transcript: 'Yes buddy, heading to Chakwal before Pehlwan Rewari runs out!',
    hasSfxFallback: false,
  },
  {
    key: 'subscribe_husain',
    label: 'Husain Gamer Subscribe',
    category: 'voice',
    priority: 8,
    cooldownMs: 12000,
    defaultFile: '/assets/audio/subscribe_husain.mp3',
    transcript: 'Subscribe to Husain Gamer!',
    hasSfxFallback: false,
  },
];

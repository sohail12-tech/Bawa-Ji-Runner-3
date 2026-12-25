export type DialogueCategory =
  | 'opening'
  | 'running'
  | 'funny'
  | 'audience'
  | 'coin'
  | 'jump'
  | 'slide'
  | 'obstacle'
  | 'rickshaw'
  | 'near_miss'
  | 'speed_boost'
  | 'distance'
  | 'zone_lahore'
  | 'zone_pindi'
  | 'zone_chakwal'
  | 'high_score'
  | 'game_over';

export interface DialogueClipDef {
  id: string;
  file: string;
  text: string;
  isRtl: boolean;
  sourceRecording: 'recording_main';
  categories: DialogueCategory[];
  minCooldownMs: number;
  allowDuringIdle: boolean;
}

export interface ConnectedDialogueGroup {
  id: string;
  category: DialogueCategory;
  clipIds: string[];
  allowDuringIdle: boolean;
  /** Consistent 2–3 second break between each spoken clip and subtitle (ms) */
  intraPauseMinMs: number;
  intraPauseMaxMs: number;
}

export interface LiveSubtitle {
  clipId: string;
  text: string;
  isRtl: boolean;
}

/**
 * Verified catalog of all 13 spoken clips sliced from the user's two uploaded recordings
 * (20261224_135700_bc6d5714.aac + 20261224_141307_b2f36182.aac).
 * Every clip boundary is silence-trimmed and normalized so audio and subtitle
 * start and end together, playing non-stop with a clean 2–3 second break.
 */
export const DIALOGUE_CLIPS: DialogueClipDef[] = [
  {
    id: 'bhag_run',
    file: '/assets/audio/bhag_run.mp3',
    text: 'Run, Phajje, run!',
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['opening', 'running', 'speed_boost'],
    minCooldownMs: 6000,
    allowDuringIdle: true,
  },
  {
    id: 'cheer_yeah',
    file: '/assets/audio/cheer_yeah.mp3',
    text: 'Yeah!',
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['coin', 'near_miss', 'high_score', 'running'],
    minCooldownMs: 6000,
    allowDuringIdle: true,
  },
  {
    id: 'cheer_yahoo',
    file: '/assets/audio/cheer_yahoo.mp3',
    text: 'Yahoo!',
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['jump', 'coin', 'speed_boost', 'near_miss', 'running'],
    minCooldownMs: 6000,
    allowDuringIdle: true,
  },
  {
    id: 'zone_lahore',
    file: '/assets/audio/zone_lahore.mp3',
    text: 'Bawaji, this is Lahore!',
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['zone_lahore', 'distance', 'running'],
    minCooldownMs: 9000,
    allowDuringIdle: true,
  },
  {
    id: 'zone_pindi',
    file: '/assets/audio/zone_pindi.mp3',
    text: 'Bawaji, this is Pindi!',
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['zone_pindi', 'distance', 'running'],
    minCooldownMs: 9000,
    allowDuringIdle: true,
  },
  {
    id: 'zone_chakwal',
    file: '/assets/audio/zone_chakwal.mp3',
    text: 'Forget everyone else, Bawaji, this is Chakwal!',
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['zone_chakwal', 'distance', 'running', 'audience'],
    minCooldownMs: 9000,
    allowDuringIdle: true,
  },
  {
    id: 'phajje_don',
    file: '/assets/audio/phajje_don.mp3',
    text: "Catching Phajje isn't just hard — it's impossible!",
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['opening', 'funny', 'running', 'speed_boost', 'high_score'],
    minCooldownMs: 8000,
    allowDuringIdle: true,
  },
  {
    id: 'rickshaw_side',
    file: '/assets/audio/rickshaw_side.mp3',
    text: 'Move the rickshaw aside, buddy!',
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['rickshaw', 'obstacle', 'slide', 'funny', 'running'],
    minCooldownMs: 7000,
    allowDuringIdle: true,
  },
  {
    id: 'pura_bhai',
    file: '/assets/audio/pura_bhai.mp3',
    text: 'Total legend, brother!',
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['high_score', 'near_miss', 'funny', 'audience', 'game_over', 'running'],
    minCooldownMs: 8000,
    allowDuringIdle: true,
  },
  {
    id: 'phajje_jaldi',
    file: '/assets/audio/phajje_jaldi.mp3',
    text: 'Phajje, are you in a hurry?',
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['funny', 'audience', 'running'],
    minCooldownMs: 10000,
    allowDuringIdle: true,
  },
  {
    id: 'chakwal_rewari',
    file: '/assets/audio/chakwal_rewari.mp3',
    text: 'Yes buddy, heading to Chakwal before Pehlwan Rewari runs out!',
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['zone_chakwal', 'funny', 'distance', 'running'],
    minCooldownMs: 10000,
    allowDuringIdle: true,
  },
  {
    id: 'chakwal_foji',
    file: '/assets/audio/chakwal_foji.mp3',
    text: "From Chakwal and not in the army? That's impossible!",
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['zone_chakwal', 'high_score', 'funny', 'audience', 'running'],
    minCooldownMs: 10000,
    allowDuringIdle: true,
  },
  {
    id: 'subscribe_husain',
    file: '/assets/audio/subscribe_husain.mp3',
    text: 'Subscribe to Husain Gamer!',
    isRtl: false,
    sourceRecording: 'recording_main',
    categories: ['audience', 'running', 'high_score'],
    minCooldownMs: 9000,
    allowDuringIdle: true,
  },
];

/**
 * Connected conversational dialogue pairs kept in natural order,
 * with a clean 2–3 second break between each spoken line.
 */
export const CONNECTED_GROUPS: ConnectedDialogueGroup[] = [
  {
    id: 'group_opening',
    category: 'opening',
    clipIds: ['bhag_run', 'phajje_don'],
    allowDuringIdle: false,
    intraPauseMinMs: 2000,
    intraPauseMaxMs: 2900,
  },
  {
    id: 'group_rewari_chat',
    category: 'zone_chakwal',
    clipIds: ['phajje_jaldi', 'chakwal_rewari'],
    allowDuringIdle: true,
    intraPauseMinMs: 2000,
    intraPauseMaxMs: 2800,
  },
  {
    id: 'group_chakwal_pride',
    category: 'zone_chakwal',
    clipIds: ['zone_chakwal', 'chakwal_foji'],
    allowDuringIdle: true,
    intraPauseMinMs: 2000,
    intraPauseMaxMs: 2800,
  },
];

export const DIALOGUE_CLIP_MAP = new Map<string, DialogueClipDef>(
  DIALOGUE_CLIPS.map((c) => [c.id, c]),
);

export const CONNECTED_GROUP_MAP = new Map<string, ConnectedDialogueGroup>(
  CONNECTED_GROUPS.map((g) => [g.id, g]),
);

/**
 * Exact 2–3 second break between every dialogue clip in gameplay:
 * audio plays with matching subtitle -> clears on end -> 2–3s break -> next audio & subtitle.
 */
export function pickNaturalPauseMs(): number {
  return 2000 + Math.floor(Math.random() * 1001);
}

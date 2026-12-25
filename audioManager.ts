import { AUDIO_SLOTS, AudioEventKey, AudioSlotDefinition } from './types';
import {
  CONNECTED_GROUP_MAP,
  DIALOGUE_CLIP_MAP,
  DIALOGUE_CLIPS,
  DialogueCategory,
  LiveSubtitle,
  pickNaturalPauseMs,
} from './dialogueSystem';
import {
  deleteAudioOverride,
  loadAllAudioOverrides,
  saveAudioOverride,
} from './storage';

export interface AudioStatusInfo {
  key: AudioEventKey;
  sourceLabel: string;
  isCustom: boolean;
  available: boolean;
}

interface QueuedGroupStep {
  clipId: string;
  intraMin: number;
  intraMax: number;
}

type PendingEventItem =
  | { kind: 'clip'; clipId: string; category: DialogueCategory }
  | { kind: 'group'; groupId: string };

interface PausedClipState {
  clipId: string;
  buffer: AudioBuffer;
  subtitle: LiveSubtitle;
  offsetSec: number;
  wasInGroup: boolean;
  isGameOver: boolean;
  nextIntraPauseMs: number;
}

const CLIP_TO_SLOT_OVERRIDE: Partial<Record<string, AudioEventKey>> = {
  bhag_run: 'game_start',
  cheer_yeah: 'near_miss',
  cheer_yahoo: 'powerup_collection',
  zone_lahore: 'zone_lahore',
  zone_pindi: 'zone_pindi',
  zone_chakwal: 'zone_chakwal',
  phajje_don: 'game_intro',
  rickshaw_side: 'obstacle_warning',
  pura_bhai: 'new_high_score',
  phajje_jaldi: 'running_shout',
  chakwal_rewari: 'chakwal_rewari',
  chakwal_foji: 'level_completion',
  subscribe_husain: 'subscribe_husain',
};

const MAX_PENDING_EVENTS = 2;

/**
 * Non-stop, zero-lag Web Audio commentary & SFX engine.
 * Plays ALL 13 verified voice-over clips continuously throughout gameplay with a
 * strict 2–3 second break between every spoken line, showing the exact matching
 * English subtitle ONLY while its corresponding audio is actively playing.
 */
export class GameAudioManager {
  private ctx: AudioContext | null = null;
  private slotDefs: Map<AudioEventKey, AudioSlotDefinition>;
  private buffers: Map<AudioEventKey, AudioBuffer> = new Map();
  private clipBuffers: Map<string, AudioBuffer> = new Map();
  private customNames: Map<AudioEventKey, string> = new Map();
  private lastPlayed: Map<AudioEventKey, number> = new Map();

  private commentaryActive = false;
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeClipId: string | null = null;
  private activeSubtitle: LiveSubtitle | null = null;
  private activeIsInGroup = false;
  private activeIsGameOver = false;
  private activeNextIntraPauseMs = 2400;
  private clipStartCtxTime = 0;
  private clipStartOffsetSec = 0;
  private pausedClip: PausedClipState | null = null;
  private pausedBreakRemainingMs: number | null = null;
  private nextBreakEndsAt = 0;
  private safetyEndTimer: number | null = null;

  private activeGroupQueue: QueuedGroupStep[] = [];
  private pendingEventQueue: PendingEventItem[] = [];
  private rotationBag: string[] = [];
  private lastClipId: string | null = null;
  private lastClipPlayedAt: Map<string, number> = new Map();
  private lastGroupPlayedAt: Map<string, number> = new Map();
  private lastEventCategoryAt: Map<DialogueCategory, number> = new Map();
  private nextDialogueTimer: number | null = null;

  private subtitleListener: ((sub: LiveSubtitle | null) => void) | null = null;
  private lastEmittedSubKey = '';

  private soundVolume = 0.85;
  private musicVolume = 0.3;
  private voiceVolume = 0.95;
  private muted = false;

  private musicInterval: number | null = null;
  private musicStep = 0;
  private initialized = false;
  private loadingPromise: Promise<void> | null = null;

  constructor() {
    this.slotDefs = new Map(AUDIO_SLOTS.map((s) => [s.key, s]));
  }

  public setSubtitleListener(listener: ((sub: LiveSubtitle | null) => void) | null): void {
    this.subtitleListener = listener;
    this.lastEmittedSubKey = '';
    this.emitSubtitle();
  }

  public getCurrentSubtitle(): LiveSubtitle | null {
    if (
      this.muted ||
      this.voiceVolume <= 0.01 ||
      !this.ctx ||
      this.ctx.state !== 'running' ||
      !this.activeVoiceSource ||
      !this.activeSubtitle
    ) {
      return null;
    }
    return this.activeSubtitle;
  }

  private emitSubtitle(): void {
    const sub = this.getCurrentSubtitle();
    const key = sub ? `${sub.clipId}|${sub.text}` : '';
    if (key === this.lastEmittedSubKey) return;
    this.lastEmittedSubKey = key;
    this.subtitleListener?.(sub);
  }

  public setVolumes(sound: number, music: number, voice: number, muted: boolean): void {
    const prevMuted = this.muted;
    const prevVoice = this.voiceVolume;
    this.soundVolume = clamp01(sound);
    this.musicVolume = clamp01(music);
    this.voiceVolume = clamp01(voice);
    this.muted = muted;

    if (muted) {
      this.stopMusic();
      this.clearNextTimer();
      this.stopActiveVoice();
      this.pausedClip = null;
      this.pausedBreakRemainingMs = null;
      this.emitSubtitle();
      return;
    }

    if (music <= 0.01) {
      this.stopMusic();
    } else if (this.commentaryActive && this.musicInterval === null) {
      this.startMusic();
    }

    if (this.voiceVolume <= 0.01) {
      this.clearNextTimer();
      this.stopActiveVoice();
      this.pausedClip = null;
      this.pausedBreakRemainingMs = null;
      this.emitSubtitle();
      return;
    }

    if (
      (prevMuted || prevVoice <= 0.01) &&
      this.commentaryActive &&
      !this.activeVoiceSource &&
      this.nextDialogueTimer === null
    ) {
      this.scheduleNextDialogue(pickNaturalPauseMs());
    }
    this.emitSubtitle();
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.ctx.onstatechange = () => {
          this.emitSubtitle();
          if (
            this.ctx?.state === 'running' &&
            this.commentaryActive &&
            !this.muted &&
            this.voiceVolume > 0.01 &&
            !this.activeVoiceSource &&
            this.nextDialogueTimer === null
          ) {
            this.advanceDialogueQueue();
          }
        };
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => this.emitSubtitle())
        .catch(() => {});
    }
    if (!this.initialized) {
      this.initialized = true;
      this.loadingPromise = this.loadAllClips();
    }
  }

  public async loadAllClips(): Promise<void> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }

    const overrides = await loadAllAudioOverrides();

    // Load all 13 built-in voice-over clips once into memory (~380KB total)
    const clipLoads = DIALOGUE_CLIPS.map(async (clip) => {
      try {
        const resp = await fetch(clip.file);
        if (!resp.ok) {
          console.warn(`Audio clip missing (${resp.status}): ${clip.file}`);
          return;
        }
        const arr = await resp.arrayBuffer();
        const buf = await this.ctx!.decodeAudioData(arr);
        this.clipBuffers.set(clip.id, buf);
        if (
          this.commentaryActive &&
          !this.activeVoiceSource &&
          this.nextDialogueTimer === null &&
          !this.muted &&
          this.voiceVolume > 0.01
        ) {
          this.advanceDialogueQueue();
        }
      } catch (err) {
        console.warn(`Audio clip decode failed for ${clip.id}:`, err);
      }
    });

    // Apply any user-uploaded slot overrides from IndexedDB
    const overrideLoads = AUDIO_SLOTS.map(async (slot) => {
      const override = overrides[slot.key];
      if (!override || !override.blob) return;
      try {
        const arr = await override.blob.arrayBuffer();
        const buf = await this.ctx!.decodeAudioData(arr);
        this.buffers.set(slot.key, buf);
        this.customNames.set(slot.key, override.fileName);
      } catch (err) {
        console.warn(`Override decode failed for ${slot.key}:`, err);
      }
    });

    await Promise.all([...clipLoads, ...overrideLoads]);

    // Mirror decoded clip buffers onto slot keys for Settings preview buttons
    for (const [clipId, slotKey] of Object.entries(CLIP_TO_SLOT_OVERRIDE)) {
      if (slotKey && !this.buffers.has(slotKey)) {
        const b = this.clipBuffers.get(clipId);
        if (b) this.buffers.set(slotKey, b);
      }
    }

    if (
      this.commentaryActive &&
      !this.activeVoiceSource &&
      this.nextDialogueTimer === null &&
      !this.muted &&
      this.voiceVolume > 0.01
    ) {
      this.advanceDialogueQueue();
    }
  }

  public async setCustomClip(key: AudioEventKey, file: File): Promise<boolean> {
    this.unlock();
    if (!this.ctx) return false;
    try {
      const arr = await file.arrayBuffer();
      const buf = await this.ctx.decodeAudioData(arr.slice(0));
      await saveAudioOverride(key, file.name, file);
      this.buffers.set(key, buf);
      this.customNames.set(key, file.name);
      return true;
    } catch {
      return false;
    }
  }

  public async resetClipToDefault(key: AudioEventKey): Promise<void> {
    await deleteAudioOverride(key);
    this.customNames.delete(key);
    this.buffers.delete(key);
    const clipId = Object.keys(CLIP_TO_SLOT_OVERRIDE).find(
      (id) => CLIP_TO_SLOT_OVERRIDE[id] === key,
    );
    if (clipId && this.clipBuffers.has(clipId)) {
      this.buffers.set(key, this.clipBuffers.get(clipId)!);
    }
  }

  public getSlotStatuses(): AudioStatusInfo[] {
    return AUDIO_SLOTS.map((slot) => {
      const isCustom = this.customNames.has(slot.key);
      const sourceLabel = isCustom
        ? this.customNames.get(slot.key)!
        : slot.defaultFile
        ? slot.defaultFile.split('/').pop() || 'Built-in clip'
        : slot.hasSfxFallback
        ? 'Procedural SFX'
        : 'Not assigned';
      return {
        key: slot.key,
        sourceLabel,
        isCustom,
        available: this.buffers.has(slot.key),
      };
    });
  }

  public getClipCount(): number {
    return DIALOGUE_CLIPS.length;
  }

  public previewSlot(key: AudioEventKey): void {
    this.unlock();
    const def = this.slotDefs.get(key);
    const buf = this.buffers.get(key);
    if (buf && this.ctx && !this.muted && this.voiceVolume > 0.01) {
      this.playVoiceBuffer({
        clipId: `preview_${key}`,
        buffer: buf,
        subtitle: {
          clipId: `preview_${key}`,
          text: def?.transcript || def?.label || '',
          isRtl: false,
        },
        interrupt: true,
        offsetSec: 0,
        isInGroup: false,
        isGameOver: false,
        nextIntraPauseMs: 0,
      });
    } else {
      this.playFallbackSfx(key);
    }
  }

  public startCommentary(): void {
    this.unlock();
    this.commentaryActive = true;
    this.pausedClip = null;
    this.pausedBreakRemainingMs = null;
    this.activeGroupQueue = [];
    this.pendingEventQueue = [];
    this.rotationBag = [];
    this.lastClipId = null;
    this.lastEventCategoryAt.clear();
    this.clearNextTimer();
    this.stopActiveVoice();
    this.emitSubtitle();

    // Seed the opening pair (each line separated by a strict 2–3s break)
    this.enqueueConnectedGroup('group_opening');
    if (!this.muted && this.voiceVolume > 0.01) {
      this.advanceDialogueQueue();
    }
  }

  public pauseCommentary(): void {
    this.commentaryActive = false;

    if (this.activeVoiceSource && this.ctx && this.activeSubtitle && this.activeClipId) {
      const playedSec = Math.max(0, this.ctx.currentTime - this.clipStartCtxTime);
      const offsetSec = this.clipStartOffsetSec + playedSec;
      const buf = this.activeVoiceSource.buffer;
      if (buf && offsetSec < buf.duration - 0.08) {
        this.pausedClip = {
          clipId: this.activeClipId,
          buffer: buf,
          subtitle: this.activeSubtitle,
          offsetSec,
          wasInGroup: this.activeIsInGroup,
          isGameOver: this.activeIsGameOver,
          nextIntraPauseMs: this.activeNextIntraPauseMs,
        };
        this.pausedBreakRemainingMs = null;
      } else {
        this.pausedClip = null;
        this.pausedBreakRemainingMs = pickNaturalPauseMs();
      }
    } else if (this.nextDialogueTimer !== null) {
      this.pausedClip = null;
      this.pausedBreakRemainingMs = Math.max(
        500,
        Math.min(3000, this.nextBreakEndsAt - performance.now()),
      );
    } else {
      this.pausedClip = null;
      this.pausedBreakRemainingMs = null;
    }

    this.clearNextTimer();
    this.stopActiveVoice();
    this.emitSubtitle();
  }

  public resumeCommentary(): void {
    this.unlock();
    this.commentaryActive = true;

    if (this.muted || this.voiceVolume <= 0.01) {
      this.pausedClip = null;
      this.pausedBreakRemainingMs = null;
      this.emitSubtitle();
      return;
    }

    if (this.pausedClip && this.ctx) {
      const saved = this.pausedClip;
      this.pausedClip = null;
      this.pausedBreakRemainingMs = null;
      if (saved.offsetSec < saved.buffer.duration - 0.06) {
        this.playVoiceBuffer({
          clipId: saved.clipId,
          buffer: saved.buffer,
          subtitle: saved.subtitle,
          interrupt: true,
          offsetSec: saved.offsetSec,
          isInGroup: saved.wasInGroup,
          isGameOver: saved.isGameOver,
          nextIntraPauseMs: saved.nextIntraPauseMs,
        });
        return;
      }
    }

    const waitMs = this.pausedBreakRemainingMs ?? pickNaturalPauseMs();
    this.pausedBreakRemainingMs = null;
    if (!this.activeVoiceSource && this.nextDialogueTimer === null) {
      this.scheduleNextDialogue(waitMs);
    }
  }

  public stopCommentary(): void {
    this.commentaryActive = false;
    this.pausedClip = null;
    this.pausedBreakRemainingMs = null;
    this.activeGroupQueue = [];
    this.pendingEventQueue = [];
    this.clearNextTimer();
    this.stopActiveVoice();
    this.emitSubtitle();
  }

  public notifyEvent(category: DialogueCategory): void {
    if (category === 'game_over') {
      this.playGameOverLine();
      return;
    }

    if (!this.commentaryActive || this.muted || this.voiceVolume <= 0.01 || !this.ctx) {
      return;
    }

    const now = performance.now();
    const minGap =
      category === 'zone_lahore' || category === 'zone_pindi' || category === 'zone_chakwal'
        ? 10000
        : category === 'distance' || category === 'high_score'
        ? 7500
        : 6500;
    const lastCat = this.lastEventCategoryAt.get(category) ?? 0;
    if (now - lastCat < minGap) return;

    if (category === 'zone_chakwal' && this.canPlayGroup('group_chakwal_pride', now)) {
      this.queueEvent({ kind: 'group', groupId: 'group_chakwal_pride' }, category, now);
      return;
    }

    const clipId = this.pickClipForCategory(category, now);
    if (!clipId) return;
    this.queueEvent({ kind: 'clip', clipId, category }, category, now);
  }

  private queueEvent(item: PendingEventItem, category: DialogueCategory, now: number): void {
    if (item.kind === 'clip') {
      if (this.activeClipId === item.clipId) return;
      if (this.pendingEventQueue.some((q) => q.kind === 'clip' && q.clipId === item.clipId)) return;
      if (this.activeGroupQueue.some((s) => s.clipId === item.clipId)) return;
    } else {
      if (this.pendingEventQueue.some((q) => q.kind === 'group' && q.groupId === item.groupId)) return;
    }

    const isUrgent =
      category === 'zone_lahore' ||
      category === 'zone_pindi' ||
      category === 'zone_chakwal' ||
      category === 'high_score' ||
      category === 'rickshaw' ||
      category === 'obstacle';

    if (this.pendingEventQueue.length >= MAX_PENDING_EVENTS) {
      if (!isUrgent) return;
      this.pendingEventQueue.shift();
    }

    this.lastEventCategoryAt.set(category, now);
    this.pendingEventQueue.push(item);

    // Strictly respect the active 2–3 second break timer — never cut the break short.
    // Only start immediately if nothing is playing AND no break timer is active.
    if (!this.activeVoiceSource && this.nextDialogueTimer === null) {
      this.advanceDialogueQueue();
    }
  }

  private playGameOverLine(): void {
    this.commentaryActive = false;
    this.pausedClip = null;
    this.pausedBreakRemainingMs = null;
    this.activeGroupQueue = [];
    this.pendingEventQueue = [];
    this.clearNextTimer();

    if (this.muted || this.voiceVolume <= 0.01 || !this.ctx) {
      this.stopActiveVoice();
      this.emitSubtitle();
      return;
    }

    const resolved = this.resolveClipPlayback('pura_bhai');
    if (!resolved) {
      this.stopActiveVoice();
      this.emitSubtitle();
      return;
    }
    this.recordClipPlayed('pura_bhai');
    this.playVoiceBuffer({
      clipId: 'pura_bhai',
      buffer: resolved.buffer,
      subtitle: resolved.subtitle,
      interrupt: true,
      offsetSec: 0,
      isInGroup: false,
      isGameOver: true,
      nextIntraPauseMs: 0,
    });
  }

  public trigger(key: AudioEventKey, force = false): void {
    if (this.muted) return;
    this.unlock();
    const def = this.slotDefs.get(key);
    if (!def) return;

    const now = performance.now();
    const last = this.lastPlayed.get(key) ?? 0;
    if (!force && now - last < def.cooldownMs) return;

    if (
      key === 'coin_collection' ||
      key === 'jumping' ||
      key === 'sliding' ||
      key === 'running' ||
      key === 'powerup_collection' ||
      key === 'speed_boost' ||
      key === 'train_warning' ||
      key === 'game_over'
    ) {
      this.lastPlayed.set(key, now);
      this.playFallbackSfx(key === 'speed_boost' ? 'powerup_collection' : key);
    }

    if (key === 'game_over') {
      this.playGameOverLine();
    }
  }

  private clearNextTimer(): void {
    if (this.nextDialogueTimer !== null) {
      window.clearTimeout(this.nextDialogueTimer);
      this.nextDialogueTimer = null;
    }
  }

  private clearSafetyTimer(): void {
    if (this.safetyEndTimer !== null) {
      window.clearTimeout(this.safetyEndTimer);
      this.safetyEndTimer = null;
    }
  }

  private scheduleNextDialogue(delayMs: number): void {
    this.clearNextTimer();
    if (!this.commentaryActive || this.muted || this.voiceVolume <= 0.01) return;
    const clamped = Math.max(400, Math.round(delayMs));
    this.nextBreakEndsAt = performance.now() + clamped;
    this.nextDialogueTimer = window.setTimeout(() => {
      this.nextDialogueTimer = null;
      this.advanceDialogueQueue();
    }, clamped);
  }

  private stopActiveVoice(): void {
    this.clearSafetyTimer();
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
      } catch {
        // Already stopped
      }
      this.activeVoiceSource = null;
    }
    this.activeClipId = null;
    this.activeSubtitle = null;
    this.activeIsInGroup = false;
    this.activeIsGameOver = false;
  }

  private resolveClipPlayback(
    clipId: string,
  ): { buffer: AudioBuffer; subtitle: LiveSubtitle } | null {
    const def = DIALOGUE_CLIP_MAP.get(clipId);
    if (!def) return null;

    const overrideKey = CLIP_TO_SLOT_OVERRIDE[clipId];
    if (overrideKey && this.customNames.has(overrideKey)) {
      const overrideBuf = this.buffers.get(overrideKey);
      if (overrideBuf) {
        const slot = this.slotDefs.get(overrideKey);
        return {
          buffer: overrideBuf,
          subtitle: {
            clipId,
            text: slot?.transcript || def.text,
            isRtl: false,
          },
        };
      }
    }

    const buf = this.clipBuffers.get(clipId);
    if (!buf) return null;
    return {
      buffer: buf,
      subtitle: {
        clipId: def.id,
        text: def.text,
        isRtl: def.isRtl,
      },
    };
  }

  private enqueueConnectedGroup(groupId: string): boolean {
    const group = CONNECTED_GROUP_MAP.get(groupId);
    if (!group) return false;
    const steps: QueuedGroupStep[] = [];
    for (const clipId of group.clipIds) {
      if (this.resolveClipPlayback(clipId)) {
        steps.push({
          clipId,
          intraMin: group.intraPauseMinMs,
          intraMax: group.intraPauseMaxMs,
        });
      }
    }
    if (steps.length === 0) return false;
    this.activeGroupQueue.push(...steps);
    this.lastGroupPlayedAt.set(groupId, performance.now());
    return true;
  }

  private canPlayGroup(groupId: string, now: number): boolean {
    const group = CONNECTED_GROUP_MAP.get(groupId);
    if (!group) return false;
    const last = this.lastGroupPlayedAt.get(groupId) ?? 0;
    if (now - last < 22000) return false;
    return group.clipIds.some((id) => this.resolveClipPlayback(id) !== null);
  }

  private recordClipPlayed(clipId: string): void {
    this.lastClipId = clipId;
    this.lastClipPlayedAt.set(clipId, performance.now());
    // Remove from current rotation bag so every line plays cleanly before repeating
    this.rotationBag = this.rotationBag.filter((id) => id !== clipId);
  }

  private pickClipForCategory(category: DialogueCategory, now: number): string | null {
    const candidates = DIALOGUE_CLIPS.filter(
      (c) => c.categories.includes(category) && this.resolveClipPlayback(c.id) !== null,
    );
    if (candidates.length === 0) return null;

    const fresh = candidates.filter((c) => {
      const last = this.lastClipPlayedAt.get(c.id) ?? 0;
      return c.id !== this.lastClipId && now - last >= c.minCooldownMs;
    });
    if (fresh.length > 0) {
      return fresh[Math.floor(Math.random() * fresh.length)].id;
    }

    const nonLast = candidates.filter((c) => c.id !== this.lastClipId);
    const pool = nonLast.length > 0 ? nonLast : candidates;
    pool.sort(
      (a, b) => (this.lastClipPlayedAt.get(a.id) ?? 0) - (this.lastClipPlayedAt.get(b.id) ?? 0),
    );
    return pool[0].id;
  }

  /**
   * Shuffle-bag non-stop selector guaranteeing ALL 13 dialogues play reliably
   * before any line repeats, never repeating the same clip back-to-back.
   */
  private pickNextFromRotationBag(): string | null {
    if (this.rotationBag.length === 0) {
      const ids = DIALOGUE_CLIPS.map((c) => c.id).filter(
        (id) => this.resolveClipPlayback(id) !== null,
      );
      if (ids.length === 0) return null;
      // Fisher-Yates shuffle
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      // Keep the next clip different from the clip that just played
      if (ids.length > 1 && ids[0] === this.lastClipId) {
        const swapIdx = 1 + Math.floor(Math.random() * (ids.length - 1));
        [ids[0], ids[swapIdx]] = [ids[swapIdx], ids[0]];
      }
      this.rotationBag = ids;
    }

    while (this.rotationBag.length > 0) {
      const nextId = this.rotationBag.shift()!;
      if (this.resolveClipPlayback(nextId)) {
        return nextId;
      }
    }
    return null;
  }

  private advanceDialogueQueue(): void {
    if (!this.commentaryActive || this.muted || this.voiceVolume <= 0.01 || !this.ctx) return;
    if (this.activeVoiceSource) return;

    this.clearNextTimer();

    // 1. Continue any active conversational pair (still with 2–3s break between lines)
    while (this.activeGroupQueue.length > 0) {
      const step = this.activeGroupQueue.shift()!;
      const resolved = this.resolveClipPlayback(step.clipId);
      if (resolved) {
        const hasMore = this.activeGroupQueue.length > 0;
        const intraMs =
          step.intraMin + Math.floor(Math.random() * Math.max(1, step.intraMax - step.intraMin + 1));
        this.recordClipPlayed(step.clipId);
        this.playVoiceBuffer({
          clipId: step.clipId,
          buffer: resolved.buffer,
          subtitle: resolved.subtitle,
          interrupt: false,
          offsetSec: 0,
          isInGroup: hasMore,
          isGameOver: false,
          nextIntraPauseMs: intraMs,
        });
        return;
      }
    }

    // 2. Play queued gameplay-event line (e.g., rickshaw warning, zone callout, high score)
    while (this.pendingEventQueue.length > 0) {
      const item = this.pendingEventQueue.shift()!;
      if (item.kind === 'group') {
        if (this.enqueueConnectedGroup(item.groupId)) {
          this.advanceDialogueQueue();
          return;
        }
      } else {
        const resolved = this.resolveClipPlayback(item.clipId);
        if (resolved) {
          this.recordClipPlayed(item.clipId);
          // If the question clip plays, queue its natural answer next (after 2–3s break)
          if (item.clipId === 'phajje_jaldi' && this.resolveClipPlayback('chakwal_rewari')) {
            this.activeGroupQueue.push({
              clipId: 'chakwal_rewari',
              intraMin: 2000,
              intraMax: 2800,
            });
          }
          this.playVoiceBuffer({
            clipId: item.clipId,
            buffer: resolved.buffer,
            subtitle: resolved.subtitle,
            interrupt: false,
            offsetSec: 0,
            isInGroup: this.activeGroupQueue.length > 0,
            isGameOver: false,
            nextIntraPauseMs: pickNaturalPauseMs(),
          });
          return;
        }
      }
    }

    // 3. Draw the next line from the full 13-clip non-stop shuffle rotation
    const nextClipId = this.pickNextFromRotationBag();
    if (nextClipId) {
      const resolved = this.resolveClipPlayback(nextClipId);
      if (resolved) {
        this.recordClipPlayed(nextClipId);
        if (nextClipId === 'phajje_jaldi' && this.resolveClipPlayback('chakwal_rewari')) {
          this.activeGroupQueue.push({
            clipId: 'chakwal_rewari',
            intraMin: 2000,
            intraMax: 2800,
          });
        }
        this.playVoiceBuffer({
          clipId: nextClipId,
          buffer: resolved.buffer,
          subtitle: resolved.subtitle,
          interrupt: false,
          offsetSec: 0,
          isInGroup: this.activeGroupQueue.length > 0,
          isGameOver: false,
          nextIntraPauseMs: pickNaturalPauseMs(),
        });
        return;
      }
    }

    // Retry once decoding completes
    this.scheduleNextDialogue(450);
  }

  private playVoiceBuffer(opts: {
    clipId: string;
    buffer: AudioBuffer;
    subtitle: LiveSubtitle;
    interrupt: boolean;
    offsetSec: number;
    isInGroup: boolean;
    isGameOver: boolean;
    nextIntraPauseMs: number;
  }): void {
    if (!this.ctx || this.muted || this.voiceVolume <= 0.01) return;
    if (this.activeVoiceSource) {
      if (!opts.interrupt) return;
      this.stopActiveVoice();
    }
    this.clearNextTimer();
    this.clearSafetyTimer();

    const safeOffset = Math.max(0, Math.min(opts.offsetSec, Math.max(0, opts.buffer.duration - 0.05)));
    const src = this.ctx.createBufferSource();
    src.buffer = opts.buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = this.voiceVolume;
    src.connect(gain);
    gain.connect(this.ctx.destination);

    this.activeVoiceSource = src;
    this.activeClipId = opts.clipId;
    this.activeSubtitle = opts.subtitle;
    this.activeIsInGroup = opts.isInGroup;
    this.activeIsGameOver = opts.isGameOver;
    this.activeNextIntraPauseMs = opts.nextIntraPauseMs;
    this.clipStartCtxTime = this.ctx.currentTime;
    this.clipStartOffsetSec = safeOffset;

    const finalize = () => {
      if (this.activeVoiceSource !== src) return;
      this.clearSafetyTimer();
      const wasInGroup = this.activeIsInGroup;
      const intraPauseMs = this.activeNextIntraPauseMs;
      const wasGameOver = this.activeIsGameOver;

      this.activeVoiceSource = null;
      this.activeClipId = null;
      this.activeSubtitle = null;
      this.activeIsInGroup = false;
      this.activeIsGameOver = false;
      this.emitSubtitle();

      if (wasGameOver) return;

      if (this.commentaryActive && !this.muted && this.voiceVolume > 0.01) {
        const breakMs =
          wasInGroup && this.activeGroupQueue.length > 0 && intraPauseMs >= 2000
            ? intraPauseMs
            : pickNaturalPauseMs();
        this.scheduleNextDialogue(breakMs);
      }
    };

    src.onended = finalize;

    try {
      src.start(0, safeOffset);
      this.emitSubtitle();
      // Safety fallback in case a mobile WebView drops onended after a tab switch
      const remainingMs = Math.max(250, (opts.buffer.duration - safeOffset) * 1000 + 380);
      this.safetyEndTimer = window.setTimeout(finalize, remainingMs);
    } catch {
      this.clearSafetyTimer();
      this.activeVoiceSource = null;
      this.activeClipId = null;
      this.activeSubtitle = null;
      this.activeIsInGroup = false;
      this.activeIsGameOver = false;
      this.emitSubtitle();
    }
  }

  private playFallbackSfx(key: AudioEventKey): void {
    if (!this.ctx || this.muted || this.soundVolume <= 0.01 || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const vol = this.soundVolume;

    if (key === 'coin_collection') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1020, now);
      osc.frequency.exponentialRampToValueAtTime(1540, now + 0.07);
      g.gain.setValueAtTime(vol * 0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (key === 'jumping') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(510, now + 0.15);
      g.gain.setValueAtTime(vol * 0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (key === 'sliding') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.18);
      g.gain.setValueAtTime(vol * 0.045, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (key === 'train_warning') {
      [220, 277].forEach((freq) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol * 0.065, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.connect(g).connect(this.ctx!.destination);
        osc.start(now);
        osc.stop(now + 0.58);
      });
    } else if (key === 'powerup_collection') {
      const notes = [523, 659, 784, 1046];
      notes.forEach((f, idx) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.05;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(vol * 0.1, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(g).connect(this.ctx!.destination);
        osc.start(t);
        osc.stop(t + 0.2);
      });
    } else if (key === 'game_over') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.34);
      g.gain.setValueAtTime(vol * 0.15, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (key === 'running') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.045);
      g.gain.setValueAtTime(vol * 0.032, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }
  }

  public startMusic(): void {
    if (this.musicInterval !== null || this.muted || this.musicVolume <= 0.01) return;
    this.unlock();
    this.musicStep = 0;
    this.musicInterval = window.setInterval(() => {
      if (!this.ctx || this.muted || this.musicVolume <= 0.01 || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const step = this.musicStep % 8;
      this.musicStep++;
      const duck = this.activeVoiceSource ? 0.28 : 1.0;

      if (step === 0 || step === 5) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(112, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
        g.gain.setValueAtTime(this.musicVolume * 0.12 * duck, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.21);
      } else if (step === 3 || step === 6) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(205, now + 0.085);
        g.gain.setValueAtTime(this.musicVolume * 0.065 * duck, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.115);
      }
    }, 220);
  }

  public stopMusic(): void {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  public dispose(): void {
    this.stopMusic();
    this.stopCommentary();
    void this.loadingPromise;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

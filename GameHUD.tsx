import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Magnet,
  Pause,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { PowerUpType, RunHudState } from '../game/types';
import type { LiveSubtitle } from '../game/dialogueSystem';

interface GameHUDProps {
  hud: RunHudState;
  subtitle?: LiveSubtitle | null;
  muted: boolean;
  showTouchControls: boolean;
  tutorialStep?: 'move' | 'jump' | 'slide' | null;
  onToggleMute: () => void;
  onPause: () => void;
  onAction: (action: 'left' | 'right' | 'jump' | 'slide') => void;
}

const POWERUP_META: Record<PowerUpType, { label: string; color: string; icon: typeof Magnet }> = {
  magnet: { label: 'Magnet', color: '#D93829', icon: Magnet },
  speed: { label: 'Boost', color: '#F5A623', icon: Zap },
  shield: { label: 'Shield', color: '#16985E', icon: Shield },
  multiplier: { label: '2x Score', color: '#FFD166', icon: Sparkles },
};

export function GameHUD({
  hud,
  subtitle,
  muted,
  showTouchControls,
  tutorialStep,
  onToggleMute,
  onPause,
  onAction,
}: GameHUDProps) {
  const activeSubtitle = subtitle !== undefined ? subtitle : hud.dialogueSubtitle;
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Score & Distance */}
        <div className="flex flex-col gap-1.5">
          <div className="rounded-xl border border-[#F5A623]/30 bg-[#0C1712]/88 px-3.5 py-2 shadow-lg">
            <div className="flex items-baseline gap-3">
              <div>
                <div className="text-[10px] font-semibold tracking-wider text-[#B6C4BC] uppercase">
                  Score {hud.multiplier > 1 ? `(${hud.multiplier}x)` : ''}
                </div>
                <div className="font-display text-3xl sm:text-4xl font-extrabold leading-none tabular-nums text-[#F7F3EA]">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="h-7 w-px bg-white/15" />
              <div>
                <div className="text-[10px] font-semibold tracking-wider text-[#B6C4BC] uppercase">
                  Dist
                </div>
                <div className="font-display text-2xl sm:text-3xl font-bold leading-none tabular-nums text-[#F5A623]">
                  {hud.distance}m
                </div>
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-lg bg-[#0C1712]/84 border border-white/10 px-2.5 py-1 text-xs text-[#E2E8DC]">
            <img
              src="/assets/aistudio/file_000000001c1461f68b974c07f9883877_3a011969.png"
              alt="Husain"
              referrerPolicy="no-referrer"
              className="h-5 w-5 rounded border border-[#F5A623]/60 object-contain shrink-0"
            />
            <span className="font-semibold text-[#F7F3EA]">{hud.zoneLabel}</span>
            {hud.zoneUrdu && <span className="font-urdu text-xs text-[#F5A623]">{hud.zoneUrdu}</span>}
          </div>
        </div>

        {/* Right: Coins & Controls */}
        <div className="flex items-start gap-2 pointer-events-auto">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#F5A623]/35 bg-[#0C1712]/88 px-3 py-2 shadow-lg">
            <Coins className="h-5 w-5 text-[#F5A623]" />
            <span className="font-display text-2xl font-bold leading-none tabular-nums text-[#F7F3EA]">
              {hud.coins}
            </span>
          </div>

          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#0C1712]/88 text-[#F7F3EA] hover:bg-[#193026] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="h-5 w-5 text-[#D93829]" /> : <Volume2 className="h-5 w-5 text-[#F5A623]" />}
          </button>

          <button
            onClick={onPause}
            aria-label="Pause game"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#0C1712]/88 text-[#F7F3EA] hover:bg-[#193026] transition-colors cursor-pointer"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Center Warnings, Turn Prompt & Toasts (never blocking the center sightline) */}
      <div className="flex flex-col items-center gap-2 mt-2 mb-auto">
        {hud.warningText && (
          <div className="rounded-lg border border-[#D93829] bg-[#6E1710]/95 px-4 py-1.5 font-display text-2xl font-extrabold tracking-wide text-white shadow-xl">
            {hud.warningText}
          </div>
        )}

        {hud.turnPrompt && (
          <div className="flex items-center gap-2 rounded-lg border border-[#F5A623] bg-[#0D5C3A]/95 px-4 py-1.5 font-display text-lg sm:text-xl font-bold tracking-wide text-[#F7F3EA] shadow-xl">
            {hud.turnPrompt.direction === 'choice' ? (
              <>
                <ArrowLeft className="h-5 w-5 text-[#F5A623]" />
                <span>Left</span>
                <span className="text-white/40">|</span>
                <ArrowUp className="h-5 w-5 text-[#F5A623]" />
                <span>Straight</span>
                <span className="text-white/40">|</span>
                <span>Right</span>
                <ArrowRight className="h-5 w-5 text-[#F5A623]" />
              </>
            ) : (
              <>
                {hud.turnPrompt.direction === 'left' ? (
                  <ArrowLeft className="h-5 w-5 text-[#F5A623]" />
                ) : (
                  <ArrowRight className="h-5 w-5 text-[#F5A623]" />
                )}
                {hud.turnPrompt.label}
              </>
            )}
          </div>
        )}

        {hud.toastText && !hud.warningText && (
          <div className="rounded-lg bg-[#0C1712]/85 px-3.5 py-1 text-xs font-semibold tracking-wide text-[#F5A623] border border-[#F5A623]/25">
            {hud.toastText}
          </div>
        )}
      </div>

      {/* First-time-only quick gesture guide (disappears after 3 quick steps and never repeats) */}
      {tutorialStep && (
        <div className="pointer-events-none fixed inset-x-0 bottom-16 sm:bottom-20 z-20 flex justify-center px-4">
          <div className="flex items-center gap-2.5 rounded-xl border border-[#F5A623]/55 bg-[#0A1510]/90 px-4 py-2 text-xs sm:text-sm font-bold text-[#F7F3EA] shadow-xl">
            {tutorialStep === 'move' && (
              <>
                <ArrowLeft className="h-4 w-4 text-[#F5A623]" />
                <span>Swipe Left / Right to switch lanes</span>
                <ArrowRight className="h-4 w-4 text-[#F5A623]" />
              </>
            )}
            {tutorialStep === 'jump' && (
              <>
                <ArrowUp className="h-4 w-4 text-[#F5A623]" />
                <span>Swipe Up to Jump</span>
              </>
            )}
            {tutorialStep === 'slide' && (
              <>
                <ArrowDown className="h-4 w-4 text-[#F5A623]" />
                <span>Swipe Down to Slide</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Bottom Area: Active Power-Ups + Optional Touch Buttons */}
      <div className="flex items-end justify-between gap-3">
        {/* Left Touch Controls (optional) */}
        <div className="pointer-events-auto flex flex-col gap-2">
          {hud.activePowerUps.length > 0 && (
            <div className="flex flex-col gap-1.5 mb-1">
              {hud.activePowerUps.map((p) => {
                const meta = POWERUP_META[p.type];
                const Icon = meta.icon;
                const pct = Math.max(0, Math.min(100, (p.remaining / p.duration) * 100));
                return (
                  <div
                    key={p.type}
                    className="w-36 rounded-lg border border-white/15 bg-[#0C1712]/88 px-2.5 py-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#F7F3EA]">
                      <span className="flex items-center gap-1">
                        <Icon className="h-3.5 w-3.5" style={{ color: meta.color }} />
                        {meta.label}
                      </span>
                      <span className="tabular-nums text-[#C8D4CE]">
                        {p.remaining.toFixed(1)}s
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: meta.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {showTouchControls && (
            <div className="flex items-center gap-2">
              <button
                onPointerDown={(e) => {
                  e.preventDefault();
                  onAction('left');
                }}
                aria-label="Move left"
                className="touch-control flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-[#0C1712]/82 text-[#F7F3EA] active:bg-[#16985E] active:scale-95 transition-transform"
              >
                <ArrowLeft className="h-7 w-7" />
              </button>
              <button
                onPointerDown={(e) => {
                  e.preventDefault();
                  onAction('right');
                }}
                aria-label="Move right"
                className="touch-control flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-[#0C1712]/82 text-[#F7F3EA] active:bg-[#16985E] active:scale-95 transition-transform"
              >
                <ArrowRight className="h-7 w-7" />
              </button>
            </div>
          )}
        </div>

        {/* Right Touch Controls (Jump / Slide) */}
        {showTouchControls && (
          <div className="pointer-events-auto flex flex-col gap-2">
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                onAction('jump');
              }}
              aria-label="Jump"
              className="touch-control flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F5A623]/40 bg-[#0C1712]/82 text-[#F5A623] active:bg-[#F5A623] active:text-[#0C1712] active:scale-95 transition-transform"
            >
              <ArrowUp className="h-7 w-7" />
            </button>
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                onAction('slide');
              }}
              aria-label="Slide"
              className="touch-control flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-[#0C1712]/82 text-[#F7F3EA] active:bg-[#16985E] active:scale-95 transition-transform"
            >
              <ArrowDown className="h-7 w-7" />
            </button>
          </div>
        )}
      </div>

      {/* Live audio-synced English subtitle (strictly below the runner's feet, only shown while audio is playing) */}
      {activeSubtitle && !muted && (
        <div
          className={`pointer-events-none fixed inset-x-0 z-20 flex justify-center px-3 sm:px-6 ${
            showTouchControls ? 'bottom-20 sm:bottom-5 sm:px-40' : 'bottom-3 sm:bottom-5'
          }`}
        >
          <div className="max-w-[92vw] sm:max-w-xl break-words rounded-xl bg-[#07110D]/88 px-4 py-1.5 text-center text-xs sm:text-sm font-semibold leading-snug text-[#F7F3EA] border border-[#F5A623]/35 shadow-lg">
            {activeSubtitle.text}
          </div>
        </div>
      )}
    </div>
  );
}

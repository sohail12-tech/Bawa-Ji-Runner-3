import { Coins, Home, RotateCcw, Trophy } from 'lucide-react';
import { RunSummary } from '../game/runnerEngine';
import { ZONES } from '../game/types';

interface GameOverModalProps {
  summary: RunSummary;
  bestScore: number;
  isNewBest: boolean;
  onRestart: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({
  summary,
  bestScore,
  isNewBest,
  onRestart,
  onMainMenu,
}: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#08100C]/86 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#F5A623]/35 bg-[#0F1E17] shadow-2xl">
        <div className="h-1.5 w-full pk-truck-stripe" />

        <div className="p-6 text-center">
          <div className="text-xs font-semibold tracking-wider text-[#F5A623] uppercase">
            {isNewBest ? 'New High Score!' : ZONES[summary.zoneReached].label}
          </div>
          <h2 className="font-display text-5xl font-extrabold tracking-wide text-[#F7F3EA] leading-tight">
            RUN OVER
          </h2>

          {/* Final Score highlight */}
          <div className="mt-4 rounded-xl border border-white/10 bg-[#0A140F] p-4">
            <div className="text-xs font-medium text-[#B6C4BC]">Final Score</div>
            <div className="font-display text-5xl font-extrabold tabular-nums text-[#F5A623]">
              {summary.score.toLocaleString()}
            </div>
            <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#C8D4CE]">
              <Trophy className="h-3.5 w-3.5 text-[#F5A623]" />
              Best: <span className="font-semibold tabular-nums text-[#F7F3EA]">{bestScore.toLocaleString()}</span>
            </div>
          </div>

          {/* Stats grid */}
          <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-lg bg-white/5 p-2.5">
              <div className="text-[10px] text-[#B6C4BC] uppercase">Distance</div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#F7F3EA]">
                {summary.distance}m
              </div>
            </div>
            <div className="rounded-lg bg-white/5 p-2.5">
              <div className="text-[10px] text-[#B6C4BC] uppercase">Coins</div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#F5A623] flex items-center justify-center gap-1">
                <Coins className="h-4 w-4" />
                {summary.coins}
              </div>
            </div>
            <div className="rounded-lg bg-white/5 p-2.5">
              <div className="text-[10px] text-[#B6C4BC] uppercase">Dodged</div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#16985E]">
                {summary.vehicles}
              </div>
            </div>
          </div>

          {/* HUSAIN Gaming banner matching game-over voice-over */}
          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#F5A623]/35 bg-[#0E1620] px-3 py-2 text-left">
            <img
              src="/assets/aistudio/file_000000001c1461f68b974c07f9883877_3a011969.png"
              alt="Husain Gaming"
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-lg border border-[#F5A623]/60 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display text-base font-extrabold tracking-wide text-[#F7F3EA] leading-tight truncate">
                HUSAIN GAMER
              </div>
              <div className="text-[11px] text-[#F5A623] truncate">
                Subscribe &amp; Share · Bawa Ji Runner
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-4 flex flex-col sm:flex-row gap-3">
            <button
              onClick={onRestart}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-[#16985E] px-5 py-3.5 font-display text-xl font-bold tracking-wide text-white hover:bg-[#1BB06D] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-5 w-5" /> RESTART
            </button>
            <button
              onClick={onMainMenu}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3.5 font-display text-xl font-bold tracking-wide text-[#F7F3EA] hover:bg-white/12 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="h-5 w-5" /> MAIN MENU
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

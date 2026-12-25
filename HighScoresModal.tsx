import { Coins, Trophy, X } from 'lucide-react';
import { CHARACTERS, SavedData, ZONES } from '../game/types';

interface HighScoresModalProps {
  save: SavedData;
  onClose: () => void;
}

export function HighScoresModal({ save, onClose }: HighScoresModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#08100C]/92 p-3 sm:p-6">
      <div className="flex w-full max-w-2xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-[#F5A623]/25 bg-[#0F1E17] shadow-2xl">
        <div className="h-1.5 w-full pk-truck-stripe" />

        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-wide text-[#F7F3EA]">
              High Scores
            </h2>
            <p className="text-xs text-[#C8D4CE]">Saved locally on your device</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close high scores"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#F7F3EA] hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="pk-scroll flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Lifetime summary strip */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-white/10 bg-[#0A140F] p-3 text-center">
              <div className="text-[11px] text-[#9FB0A7]">Best Score</div>
              <div className="font-display text-3xl font-extrabold tabular-nums text-[#F5A623]">
                {save.bestScore.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0A140F] p-3 text-center">
              <div className="text-[11px] text-[#9FB0A7]">Best Distance</div>
              <div className="font-display text-3xl font-extrabold tabular-nums text-[#F7F3EA]">
                {save.bestDistance}m
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0A140F] p-3 text-center">
              <div className="text-[11px] text-[#9FB0A7]">Total Runs</div>
              <div className="font-display text-3xl font-extrabold tabular-nums text-[#16985E]">
                {save.totalRuns}
              </div>
            </div>
          </div>

          {/* Leaderboard table */}
          {save.highScores.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#0A140F] p-8 text-center">
              <Trophy className="mx-auto h-10 w-10 text-[#F5A623]/40" />
              <p className="mt-2 text-sm text-[#B6C4BC]">
                No runs recorded yet. Tap PLAY to set your first score!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A140F]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[#9FB0A7]">
                    <th className="py-2.5 px-3 font-medium">#</th>
                    <th className="py-2.5 px-3 font-medium">Runner</th>
                    <th className="py-2.5 px-3 font-medium">Score</th>
                    <th className="py-2.5 px-3 font-medium">Dist</th>
                    <th className="py-2.5 px-3 font-medium">Coins</th>
                    <th className="py-2.5 px-3 font-medium hidden sm:table-cell">Zone</th>
                  </tr>
                </thead>
                <tbody>
                  {save.highScores.map((entry, idx) => {
                    const charName =
                      CHARACTERS.find((c) => c.id === entry.characterId)?.name ?? entry.characterId;
                    return (
                      <tr
                        key={`${entry.date}-${entry.score}-${idx}`}
                        className="border-b border-white/5 last:border-b-0"
                      >
                        <td className="py-2.5 px-3 font-bold tabular-nums text-[#F5A623]">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-[#F7F3EA]">{charName}</td>
                        <td className="py-2.5 px-3 font-bold tabular-nums text-[#F7F3EA]">
                          {entry.score.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-[#C8D4CE]">
                          {entry.distance}m
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-[#F5A623]">
                          <span className="inline-flex items-center gap-1">
                            <Coins className="h-3 w-3" /> {entry.coins}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[#9FB0A7] hidden sm:table-cell">
                          {ZONES[entry.zoneReached]?.label ?? entry.zoneReached}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { Check, Coins, X } from 'lucide-react';
import { MissionProgress } from '../game/types';

interface MissionsModalProps {
  missions: MissionProgress[];
  onClaim: (missionId: string) => void;
  onClose: () => void;
}

export function MissionsModal({ missions, onClaim, onClose }: MissionsModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#08100C]/92 p-3 sm:p-6">
      <div className="flex w-full max-w-2xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-[#F5A623]/25 bg-[#0F1E17] shadow-2xl">
        <div className="h-1.5 w-full pk-truck-stripe" />

        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-wide text-[#F7F3EA]">
              Missions
            </h2>
            <p className="text-xs text-[#C8D4CE]">Complete targets to earn bonus coins</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close missions"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#F7F3EA] hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="pk-scroll flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {missions.map((m) => {
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
            const done = m.progress >= m.target;
            return (
              <div
                key={m.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0A140F] p-4"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-semibold text-[#F7F3EA] text-sm sm:text-base">
                      {m.title}
                    </h3>
                    <span className="text-xs tabular-nums text-[#F5A623] shrink-0">
                      {m.progress} / {m.target}
                    </span>
                  </div>
                  <p className="text-xs text-[#9FB0A7] mt-0.5">{m.description}</p>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: done ? '#16985E' : '#F5A623',
                      }}
                    />
                  </div>
                </div>

                <div className="shrink-0">
                  {m.claimed ? (
                    <div className="inline-flex items-center gap-1 rounded-lg bg-white/8 px-3.5 py-2 text-xs font-semibold text-[#8EA398]">
                      <Check className="h-4 w-4 text-[#16985E]" /> Claimed
                    </div>
                  ) : done ? (
                    <button
                      onClick={() => onClaim(m.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5A623] px-4 py-2 text-xs font-bold text-[#0C1712] hover:bg-[#FFB73B] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Coins className="h-4 w-4" /> Claim +{m.rewardCoins}
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold tabular-nums text-[#C8D4CE]">
                      <Coins className="h-3.5 w-3.5 text-[#F5A623]" /> +{m.rewardCoins}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

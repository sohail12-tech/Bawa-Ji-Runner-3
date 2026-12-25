import { Check, Coins, Gift, X } from 'lucide-react';
import { REWARD_DAYS } from '../game/types';

interface RewardsModalProps {
  totalCoins: number;
  claimedDays: number[];
  lastClaimDate: string | null;
  onClaimDay: (day: number, coins: number) => void;
  onClose: () => void;
}

export function RewardsModal({
  totalCoins,
  claimedDays,
  lastClaimDate,
  onClaimDay,
  onClose,
}: RewardsModalProps) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const canClaimToday = lastClaimDate !== todayStr;
  const nextDay = REWARD_DAYS.find((d) => !claimedDays.includes(d.day))?.day ?? null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#08100C]/92 p-3 sm:p-6">
      <div className="flex w-full max-w-2xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-[#F5A623]/25 bg-[#0F1E17] shadow-2xl">
        <div className="h-1.5 w-full pk-truck-stripe" />

        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-wide text-[#F7F3EA]">
              Daily Rewards
            </h2>
            <p className="text-xs text-[#C8D4CE] flex items-center gap-1.5">
              Balance:
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-[#F5A623]">
                <Coins className="h-3.5 w-3.5" /> {totalCoins.toLocaleString()} coins
              </span>
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close rewards"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#F7F3EA] hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="pk-scroll flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {REWARD_DAYS.map((r) => {
              const claimed = claimedDays.includes(r.day);
              const isNext = r.day === nextDay && canClaimToday;
              return (
                <div
                  key={r.day}
                  className={`flex flex-col justify-between rounded-xl border p-4 text-center ${
                    r.day === 7 ? 'col-span-2 sm:col-span-3' : ''
                  } ${
                    isNext
                      ? 'border-[#F5A623] bg-[#162D23]'
                      : claimed
                      ? 'border-[#16985E]/40 bg-[#0A140F]'
                      : 'border-white/10 bg-[#0A140F]'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-[#C8D4CE]">Day {r.day}</div>
                    <div className="mt-1 flex items-center justify-center gap-1 font-display text-3xl font-extrabold tabular-nums text-[#F5A623]">
                      {r.day === 7 ? <Gift className="h-6 w-6" /> : <Coins className="h-5 w-5" />}
                      {r.coins}
                    </div>
                    <div className="text-[11px] text-[#96A9A0] mt-0.5">{r.label}</div>
                  </div>

                  <div className="mt-3">
                    {claimed ? (
                      <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#16985E]">
                        <Check className="h-4 w-4" /> Collected
                      </div>
                    ) : isNext ? (
                      <button
                        onClick={() => onClaimDay(r.day, r.coins)}
                        className="w-full rounded-lg bg-[#F5A623] py-2 text-xs font-bold text-[#0C1712] hover:bg-[#FFB73B] transition-colors cursor-pointer"
                      >
                        COLLECT NOW
                      </button>
                    ) : (
                      <div className="text-[11px] text-[#7D9087]">Locked</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {!canClaimToday && (
            <p className="mt-4 text-center text-xs text-[#9FB0A7]">
              Today&apos;s reward has been collected. Come back tomorrow for the next bonus.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

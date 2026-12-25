import {
  ChevronRight,
  Coins,
  Download,
  Gift,
  MapPin,
  Play,
  Settings,
  Target,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CHARACTERS, ModalType, SavedData } from '../game/types';

interface MainMenuProps {
  save: SavedData;
  claimableMissions: number;
  canClaimDaily: boolean;
  onPlay: () => void;
  onOpenModal: (modal: ModalType) => void;
  onToggleMute: () => void;
}

export function MainMenu({
  save,
  claimableMissions,
  canClaimDaily,
  onPlay,
  onOpenModal,
  onToggleMute,
}: MainMenuProps) {
  const activeChar = CHARACTERS.find((c) => c.id === save.selectedCharacter) || CHARACTERS[0];
  const isCustomCity = save.selectedCityId !== 'default';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3.5 sm:p-6">
      {/* Subtle top/bottom cinematic gradients so UI reads cleanly over bright daylight 3D sky */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-28 bg-gradient-to-b from-[#07110D]/72 to-transparent -z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#07110D]/88 via-[#07110D]/45 to-transparent -z-10"
      />

      {/* Top Lobby Header */}
      <div className="flex items-start justify-between gap-2.5">
        {/* Left: Hussain Crest + Stylized Title Lockup */}
        <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3.5 rounded-2xl border border-[#F5A623]/40 bg-[#0A1510]/88 pl-2 pr-3.5 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.48)]">
          <img
            src="/assets/aistudio/file_000000001c1461f68b974c07f9883877_3a011969.png"
            alt="Husain Gaming logo"
            referrerPolicy="no-referrer"
            className="h-11 w-11 sm:h-14 sm:w-14 rounded-xl border border-[#F5A623]/75 bg-[#0E1620] object-contain shrink-0"
          />
          <div className="leading-none">
            <div className="flex items-center gap-1.5">
              <span className="font-urdu text-sm sm:text-base leading-none text-[#F5A623]">
                باوا جی رنر
              </span>
              <span className="text-[10px] font-bold tracking-widest uppercase text-[#9FB0A7] hidden sm:inline">
                HUSAIN
              </span>
            </div>
            <h1 className="mt-0.5 font-display text-2xl sm:text-4xl font-extrabold tracking-wide text-[#F7F3EA]">
              BAWA JI RUNNER
            </h1>
            <div className="mt-0.5 text-[10px] sm:text-[11px] font-medium text-[#C8D4CE]">
              8 Locations · Lahore · Pindi · Chakwal · Islamabad
            </div>
          </div>
        </div>

        {/* Right: Currency, Best Score & Mute */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#F5A623]/45 bg-[#0A1510]/90 px-2.5 sm:px-3.5 py-2 shadow-lg">
            <Coins className="h-4 w-4 sm:h-5 sm:w-5 text-[#F5A623]" />
            <span className="font-display text-xl sm:text-2xl font-extrabold leading-none tabular-nums text-[#F7F3EA]">
              {save.coins.toLocaleString()}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A1510]/90 px-3.5 py-2 shadow-lg">
            <Trophy className="h-4 w-4 text-[#F5A623]" />
            <span className="font-display text-2xl font-extrabold leading-none tabular-nums text-[#F7F3EA]">
              {save.bestScore.toLocaleString()}
            </span>
          </div>

          <button
            onClick={onToggleMute}
            aria-label={save.muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-white/20 bg-[#0A1510]/90 text-[#F7F3EA] hover:border-[#F5A623]/60 hover:bg-[#162C22] transition-colors cursor-pointer shadow-lg"
          >
            {save.muted ? (
              <VolumeX className="h-5 w-5 text-[#D93829]" />
            ) : (
              <Volume2 className="h-5 w-5 text-[#F5A623]" />
            )}
          </button>
        </div>
      </div>

      {/* Middle Stage: Left quick runner tag, open hero center for 3D character, Right sleek vertical icon rail */}
      <div className="flex flex-1 items-center justify-between gap-2 py-2">
        {/* Left compact best score on mobile */}
        <div className="hidden sm:flex" />

        {/* Right Vertical Lobby Action Rail */}
        <div className="pointer-events-auto ml-auto flex flex-col gap-2">
          <button
            onClick={() => onOpenModal('missions')}
            className="relative flex w-14 sm:w-[68px] flex-col items-center gap-0.5 rounded-2xl border border-white/15 bg-[#0A1510]/88 py-2.5 px-1 text-[10px] font-bold tracking-wide text-[#F7F3EA] hover:border-[#16985E] hover:bg-[#12261D] transition-all cursor-pointer shadow-lg"
          >
            <Target className="h-4 w-4 sm:h-5 sm:w-5 text-[#16985E]" />
            <span>Missions</span>
            {claimableMissions > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D93829] px-1 text-[10px] font-extrabold text-white border border-[#0A1510]">
                {claimableMissions}
              </span>
            )}
          </button>

          <button
            onClick={() => onOpenModal('rewards')}
            className="relative flex w-14 sm:w-[68px] flex-col items-center gap-0.5 rounded-2xl border border-white/15 bg-[#0A1510]/88 py-2.5 px-1 text-[10px] font-bold tracking-wide text-[#F7F3EA] hover:border-[#F5A623] hover:bg-[#12261D] transition-all cursor-pointer shadow-lg"
          >
            <Gift className="h-4 w-4 sm:h-5 sm:w-5 text-[#D93829]" />
            <span>Rewards</span>
            {canClaimDaily && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#F5A623] text-[9px] font-black text-[#0A1510] border border-[#0A1510]">
                !
              </span>
            )}
          </button>

          <button
            onClick={() => onOpenModal('highscores')}
            className="flex w-14 sm:w-[68px] flex-col items-center gap-0.5 rounded-2xl border border-white/15 bg-[#0A1510]/88 py-2.5 px-1 text-[10px] font-bold tracking-wide text-[#F7F3EA] hover:border-[#F5A623] hover:bg-[#12261D] transition-all cursor-pointer shadow-lg"
          >
            <Trophy className="h-4 w-4 sm:h-5 sm:w-5 text-[#F5A623]" />
            <span>Scores</span>
          </button>

          <button
            onClick={() => onOpenModal('settings')}
            className="flex w-14 sm:w-[68px] flex-col items-center gap-0.5 rounded-2xl border border-white/15 bg-[#0A1510]/88 py-2.5 px-1 text-[10px] font-bold tracking-wide text-[#F7F3EA] hover:border-white/40 hover:bg-[#12261D] transition-all cursor-pointer shadow-lg"
          >
            <Settings className="h-4 w-4 sm:h-5 sm:w-5 text-[#C8D4CE]" />
            <span>Settings</span>
          </button>

          <button
            onClick={() => onOpenModal('download')}
            title="Full Project Download"
            className="flex w-14 sm:w-[68px] flex-col items-center gap-0.5 rounded-2xl border border-[#F5A623]/45 bg-[#0A1510]/88 py-2.5 px-1 text-[10px] font-bold tracking-wide text-[#F5A623] hover:bg-[#1D1A0E] transition-all cursor-pointer shadow-lg"
          >
            <Download className="h-4 w-4 sm:h-5 sm:w-5" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {/* Bottom Stylish Lobby Deck */}
      <div className="pointer-events-auto mx-auto w-full max-w-2xl flex flex-col gap-2.5">
        {/* Loadout Selector Row: Character + City + Big PLAY Trigger */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-stretch gap-2">
          {/* Character Card */}
          <button
            onClick={() => onOpenModal('characters')}
            className="flex items-center justify-between gap-2 rounded-2xl border border-white/18 bg-[#0A1510]/90 px-3.5 py-2.5 text-left hover:border-[#F5A623]/70 hover:bg-[#13261E] transition-all cursor-pointer shadow-xl"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F5A623]/50"
                style={{ backgroundColor: `${activeChar.accentColor}30` }}
              >
                <Users className="h-4 w-4 text-[#F5A623]" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#F5A623]">
                  Character · GLB
                </div>
                <div className="font-display text-lg font-bold leading-none text-[#F7F3EA] truncate">
                  {activeChar.name} · Add Own
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-[#9FB0A7] shrink-0" />
          </button>

          {/* Hero PLAY CTA */}
          <button
            onClick={onPlay}
            className="order-first sm:order-none flex items-center justify-center gap-2.5 rounded-2xl border-2 border-[#FFD166] bg-gradient-to-b from-[#1AB06B] to-[#0D5C3A] px-10 py-3.5 font-display text-4xl font-extrabold tracking-wider text-[#F7F3EA] shadow-[0_10px_28px_rgba(13,92,58,0.55),0_4px_0_#083B25] hover:brightness-110 active:translate-y-0.5 active:shadow-[0_2px_0_#083B25] transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="h-7 w-7 fill-[#FFD166] text-[#FFD166]" />
            PLAY
          </button>

          {/* City Select Card */}
          <button
            onClick={() => onOpenModal('cities')}
            className="flex items-center justify-between gap-2 rounded-2xl border border-white/18 bg-[#0A1510]/90 px-3.5 py-2.5 text-left hover:border-[#16985E]/80 hover:bg-[#13261E] transition-all cursor-pointer shadow-xl"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#16985E]/50 bg-[#16985E]/20">
                <MapPin className="h-4 w-4 text-[#16985E]" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#16985E]">
                  City · GLB
                </div>
                <div className="font-display text-lg font-bold leading-none text-[#F7F3EA] truncate">
                  {isCustomCity ? 'Custom City GLB' : 'Add / Select City'}
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-[#9FB0A7] shrink-0" />
          </button>
        </div>

        {/* Sleek Truck-Art Brand Strip */}
        <div className="overflow-hidden rounded-xl border border-[#F5A623]/35 bg-[#0A140F]/92 shadow-lg">
          <div className="h-1 w-full pk-truck-stripe" />
          <div className="flex items-center justify-between gap-2 px-3 py-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-sm font-extrabold tracking-wide text-[#F5A623] whitespace-nowrap">
                HUSAIN GAMING
              </span>
              <span className="text-white/25 hidden sm:inline">·</span>
              <span className="text-[11px] text-[#C8D4CE] truncate">
                Swipe or Arrow Keys / WASD · Best: {save.bestScore.toLocaleString()}
              </span>
            </div>
            <button
              onClick={() => onOpenModal('download')}
              className="shrink-0 inline-flex items-center gap-1 rounded-md bg-[#F5A623] px-2.5 py-0.5 font-display text-xs font-extrabold tracking-wide text-[#0C1712] hover:bg-[#FFB73B] transition-colors cursor-pointer"
            >
              <Download className="h-3 w-3" />
              FULL PROJECT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

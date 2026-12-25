import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Home, Play, RotateCcw, Settings } from 'lucide-react';
import { GameAudioManager } from './game/audioManager';
import { RunnerGameEngine, RunSummary } from './game/runnerEngine';
import {
  getMissionList,
  loadSaveData,
  persistSaveData,
  recordRunResult,
} from './game/storage';
import {
  CharacterId,
  CustomCityMeta,
  GameScreen,
  ModalType,
  RunHudState,
  SavedData,
} from './game/types';
import type { LiveSubtitle } from './game/dialogueSystem';
import { HussainSplash } from './components/HussainSplash';
import { MainMenu } from './components/MainMenu';
import { GameHUD } from './components/GameHUD';
import { CharacterSelect } from './components/CharacterSelect';
import { CitySelect } from './components/CitySelect';
import { MissionsModal } from './components/MissionsModal';
import { RewardsModal } from './components/RewardsModal';
import { HighScoresModal } from './components/HighScoresModal';
import { SettingsModal } from './components/SettingsModal';
import { GameOverModal } from './components/GameOverModal';
import { DownloadModal } from './components/DownloadModal';

const INITIAL_HUD: RunHudState = {
  score: 0,
  distance: 0,
  coins: 0,
  speedKmh: 35,
  zone: 'lahore_station',
  zoneLabel: 'Lahore Railway Station',
  zoneUrdu: 'لاہور ریلوے سٹیشن',
  multiplier: 1,
  vehiclesAvoided: 0,
  jumpsCount: 0,
  slidesCount: 0,
  nearMissCount: 0,
  powerupsCollected: 0,
  turnsHit: 0,
  activePowerUps: [],
  warningText: null,
  turnPrompt: null,
  toastText: null,
  dialogueSubtitle: null,
  isNewBest: false,
  hasShield: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RunnerGameEngine | null>(null);
  const audioRef = useRef<GameAudioManager | null>(null);
  if (!audioRef.current) {
    audioRef.current = new GameAudioManager();
  }

  const [save, setSave] = useState<SavedData>(() => loadSaveData());
  const saveRef = useRef<SavedData>(save);
  saveRef.current = save;

  const [screen, setScreen] = useState<GameScreen>('splash');
  const [modal, setModal] = useState<ModalType>('none');
  const [hud, setHud] = useState<RunHudState>(INITIAL_HUD);
  const [lastSummary, setLastSummary] = useState<RunSummary | null>(null);
  const [lastWasNewBest, setLastWasNewBest] = useState(false);
  const [cityError, setCityError] = useState<string | null>(null);
  const [liveSubtitle, setLiveSubtitle] = useState<LiveSubtitle | null>(null);
  const [tutorialStep, setTutorialStep] = useState<'move' | 'jump' | 'slide' | null>(null);
  const tutorialStepRef = useRef<'move' | 'jump' | 'slide' | null>(null);
  tutorialStepRef.current = tutorialStep;
  const dispatchInputRef = useRef<(action: 'left' | 'right' | 'jump' | 'slide') => void>(() => {});

  const screenRef = useRef<GameScreen>(screen);
  screenRef.current = screen;

  const modalRef = useRef<ModalType>(modal);
  modalRef.current = modal;

  // Sync volume preferences to audio manager
  useEffect(() => {
    audioRef.current?.setVolumes(
      save.soundVolume,
      save.musicVolume,
      save.voiceVolume,
      save.muted,
    );
  }, [save.soundVolume, save.musicVolume, save.voiceVolume, save.muted]);

  // Mount Three.js endless runner engine once inside isolated ref container
  useEffect(() => {
    const container = canvasMountRef.current;
    const audio = audioRef.current!;
    if (!container) return;

    const engine = new RunnerGameEngine({
      container,
      audio,
      characterId: saveRef.current.selectedCharacter,
      selectedCityId: saveRef.current.selectedCityId,
      onHudUpdate: (nextHud) => setHud(nextHud),
      onGameOver: (summary) => {
        const { updated, isNewBest } = recordRunResult(saveRef.current, {
          ...summary,
          characterId: saveRef.current.selectedCharacter,
        });
        saveRef.current = updated;
        setSave(updated);
        setLastSummary(summary);
        setLastWasNewBest(isNewBest);
        setScreen('gameover');
      },
      getBestScore: () => saveRef.current.bestScore,
      onCityError: (msg) => setCityError(msg),
    });
    engineRef.current = engine;

    audio.setSubtitleListener((sub) => setLiveSubtitle(sub));

    return () => {
      audio.setSubtitleListener(null);
      engine.dispose();
      engineRef.current = null;
      audio.dispose();
    };
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalRef.current !== 'none') {
        if (e.key === 'Escape') setModal('none');
        return;
      }
      if (screenRef.current === 'playing') {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          dispatchInputRef.current('left');
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          dispatchInputRef.current('right');
        } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
          e.preventDefault();
          dispatchInputRef.current('jump');
        } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
          e.preventDefault();
          dispatchInputRef.current('slide');
        } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
          engineRef.current?.pause();
          setScreen('paused');
        }
      } else if (screenRef.current === 'paused' && (e.key === 'Escape' || e.key === 'p' || e.key === 'P')) {
        engineRef.current?.resume();
        setScreen('playing');
      } else if (screenRef.current === 'gameover' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        engineRef.current?.startRun();
        setScreen('playing');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Mobile swipe gesture controls on the game canvas wrapper
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (screenRef.current !== 'playing') return;
    const t = e.touches[0];
    if (t) {
      touchStartRef.current = { x: t.clientX, y: t.clientY };
    }
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (screenRef.current !== 'playing' || !touchStartRef.current) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 24) return;

    if (absX > absY) {
      dispatchInputRef.current(dx > 0 ? 'right' : 'left');
    } else {
      dispatchInputRef.current(dy < 0 ? 'jump' : 'slide');
    }
  }, []);

  const updateSave = useCallback((patch: Partial<SavedData>) => {
    setSave((prev) => {
      const next = { ...prev, ...patch };
      persistSaveData(next);
      return next;
    });
  }, []);

  const advanceTutorial = useCallback((action: 'left' | 'right' | 'jump' | 'slide') => {
    const step = tutorialStepRef.current;
    if (!step) return;
    if (step === 'move' && (action === 'left' || action === 'right')) {
      setTutorialStep('jump');
    } else if (step === 'jump' && action === 'jump') {
      setTutorialStep('slide');
    } else if (step === 'slide' && action === 'slide') {
      setTutorialStep(null);
      updateSave({ tutorialCompleted: true });
    }
  }, [updateSave]);

  const dispatchInput = useCallback(
    (action: 'left' | 'right' | 'jump' | 'slide') => {
      engineRef.current?.handleInput(action);
      advanceTutorial(action);
    },
    [advanceTutorial],
  );
  dispatchInputRef.current = dispatchInput;

  // Auto-dismiss first-run tutorial after 65m so it never lingers on screen
  useEffect(() => {
    if (screen === 'playing' && tutorialStep && hud.distance >= 65) {
      setTutorialStep(null);
      updateSave({ tutorialCompleted: true });
    }
  }, [screen, tutorialStep, hud.distance, updateSave]);

  const handlePlay = useCallback(() => {
    audioRef.current?.unlock();
    setModal('none');
    setScreen('playing');
    if (!saveRef.current.tutorialCompleted && saveRef.current.totalRuns === 0) {
      setTutorialStep('move');
    } else {
      setTutorialStep(null);
    }
    engineRef.current?.startRun();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pause();
    setScreen('paused');
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resume();
    setScreen('playing');
  }, []);

  const handleRestart = useCallback(() => {
    setModal('none');
    setScreen('playing');
    engineRef.current?.startRun();
  }, []);

  const handleMainMenu = useCallback(() => {
    setModal('none');
    setScreen('menu');
    engineRef.current?.returnToMenu();
  }, []);

  const handleSelectCharacter = useCallback(
    (id: CharacterId) => {
      updateSave({ selectedCharacter: id });
      engineRef.current?.setCharacter(id);
    },
    [updateSave],
  );

  const handleSelectCity = useCallback(
    async (
      cityId: string,
      override?: { rotationYDeg?: number; scaleMultiplier?: number },
    ): Promise<{ ok: boolean; error?: string; meta?: CustomCityMeta }> => {
      const res = await engineRef.current?.setCity(cityId, override);
      if (res?.ok) {
        setCityError(null);
        updateSave({ selectedCityId: cityId });
        return res;
      }
      return res || { ok: false, error: 'Game engine is not ready yet.' };
    },
    [updateSave],
  );

  const handleModelChanged = useCallback(
    (id: CharacterId) => {
      if (id === saveRef.current.selectedCharacter) {
        engineRef.current?.setCharacter(id);
      }
    },
    [],
  );

  const handleToggleMute = useCallback(() => {
    audioRef.current?.unlock();
    updateSave({ muted: !saveRef.current.muted });
  }, [updateSave]);

  const handleSplashDone = useCallback(() => {
    audioRef.current?.unlock();
    setScreen((prev) => (prev === 'splash' ? 'menu' : prev));
  }, []);

  const missions = useMemo(() => getMissionList(save), [save]);
  const claimableMissions = useMemo(
    () => missions.filter((m) => m.progress >= m.target && !m.claimed).length,
    [missions],
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  const canClaimDaily =
    save.lastClaimDate !== todayStr && save.claimedRewardDays.length < 7;

  const handleClaimMission = useCallback(
    (missionId: string) => {
      const targetMission = getMissionList(saveRef.current).find((m) => m.id === missionId);
      if (!targetMission || targetMission.claimed || targetMission.progress < targetMission.target) {
        return;
      }
      audioRef.current?.trigger('powerup_collection', true);
      setSave((prev) => {
        const next: SavedData = {
          ...prev,
          coins: prev.coins + targetMission.rewardCoins,
          missions: {
            ...prev.missions,
            [missionId]: { progress: targetMission.progress, claimed: true },
          },
        };
        persistSaveData(next);
        return next;
      });
    },
    [],
  );

  const handleClaimRewardDay = useCallback((day: number, coins: number) => {
    const today = new Date().toISOString().slice(0, 10);
    if (saveRef.current.lastClaimDate === today) return;
    audioRef.current?.trigger('powerup_collection', true);
    setSave((prev) => {
      const next: SavedData = {
        ...prev,
        coins: prev.coins + coins,
        claimedRewardDays: prev.claimedRewardDays.includes(day)
          ? prev.claimedRewardDays
          : [...prev.claimedRewardDays, day],
        lastClaimDate: today,
      };
      persistSaveData(next);
      return next;
    });
  }, []);

  return (
    <div
      className="relative h-[100dvh] w-screen overflow-hidden bg-[#0C1712]"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={canvasMountRef} className="absolute inset-0 z-0 h-full w-full" />

      {/* Hussain Logo Splash Intro (plays first on game launch, then enters home lobby) */}
      {screen === 'splash' && <HussainSplash onComplete={handleSplashDone} />}

      {/* Main Menu / Home Lobby Overlay */}
      {screen === 'menu' && modal === 'none' && (
        <MainMenu
          save={save}
          claimableMissions={claimableMissions}
          canClaimDaily={canClaimDaily}
          onPlay={handlePlay}
          onOpenModal={(m) => {
            audioRef.current?.unlock();
            setModal(m);
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {screen === 'playing' && (
        <GameHUD
          hud={hud}
          subtitle={liveSubtitle}
          muted={save.muted}
          showTouchControls={save.showTouchControls}
          tutorialStep={tutorialStep}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onAction={dispatchInput}
        />
      )}

      {/* Pause Overlay */}
      {screen === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#08100C]/82 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#F5A623]/30 bg-[#0F1E17] p-6 text-center shadow-2xl">
            <h2 className="font-display text-4xl font-extrabold tracking-wide text-[#F7F3EA]">
              PAUSED
            </h2>
            <p className="mt-1 text-xs text-[#C8D4CE]">
              Score: {hud.score.toLocaleString()} · {hud.distance}m
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={handleResume}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#16985E] py-3 font-display text-xl font-bold text-white hover:bg-[#1AB06B] cursor-pointer"
              >
                <Play className="h-5 w-5" /> RESUME
              </button>
              <button
                onClick={handleRestart}
                className="flex items-center justify-center gap-2 rounded-xl bg-white/10 py-3 font-display text-xl font-bold text-[#F7F3EA] hover:bg-white/18 cursor-pointer"
              >
                <RotateCcw className="h-5 w-5" /> RESTART
              </button>
              <button
                onClick={() => setModal('settings')}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#F5A623]/18 border border-[#F5A623]/40 py-2.5 font-display text-lg font-bold text-[#F5A623] hover:bg-[#F5A623]/28 cursor-pointer"
              >
                <Settings className="h-5 w-5" /> SETTINGS · GLB
              </button>
              <button
                onClick={handleMainMenu}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 py-3 font-display text-xl font-bold text-[#C8D4CE] hover:bg-white/10 cursor-pointer"
              >
                <Home className="h-5 w-5" /> MAIN MENU
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Screen */}
      {screen === 'gameover' && lastSummary && (
        <>
          <GameOverModal
            summary={lastSummary}
            bestScore={save.bestScore}
            isNewBest={lastWasNewBest}
            onRestart={handleRestart}
            onMainMenu={handleMainMenu}
          />
          {liveSubtitle && !save.muted && (
            <div className="pointer-events-none fixed inset-x-0 bottom-3 sm:bottom-5 z-50 flex justify-center px-4">
              <div className="max-w-[92vw] sm:max-w-xl break-words rounded-xl bg-[#07110D]/92 px-4 py-1.5 text-center text-xs sm:text-sm font-semibold leading-snug text-[#F7F3EA] border border-[#F5A623]/35 shadow-xl">
                {liveSubtitle.text}
              </div>
            </div>
          )}
        </>
      )}

      {/* Modals */}
      {modal === 'characters' && (
        <CharacterSelect
          selectedId={save.selectedCharacter}
          onSelect={handleSelectCharacter}
          onModelChanged={handleModelChanged}
          onClose={() => setModal('none')}
        />
      )}
      {modal === 'cities' && (
        <CitySelect
          selectedCityId={save.selectedCityId}
          onSelectCity={handleSelectCity}
          onClose={() => setModal('none')}
        />
      )}
      {modal === 'missions' && (
        <MissionsModal
          missions={missions}
          onClaim={handleClaimMission}
          onClose={() => setModal('none')}
        />
      )}
      {modal === 'rewards' && (
        <RewardsModal
          totalCoins={save.coins}
          claimedDays={save.claimedRewardDays}
          lastClaimDate={save.lastClaimDate}
          onClaimDay={handleClaimRewardDay}
          onClose={() => setModal('none')}
        />
      )}
      {modal === 'highscores' && (
        <HighScoresModal save={save} onClose={() => setModal('none')} />
      )}
      {modal === 'settings' && (
        <SettingsModal
          save={save}
          audio={audioRef.current!}
          onUpdateSave={updateSave}
          onSelectCharacter={handleSelectCharacter}
          onCharacterModelChanged={handleModelChanged}
          onSelectCity={handleSelectCity}
          onOpenCharacterManager={() => setModal('characters')}
          onOpenCityManager={() => setModal('cities')}
          onClose={() => setModal('none')}
        />
      )}
      {modal === 'download' && <DownloadModal onClose={() => setModal('none')} />}

      {/* Clear error dialog when a selected GLB city fails to load (never silently reverts to old environment) */}
      {cityError && modal !== 'cities' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#08100C]/90 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#D93829]/60 bg-[#1B1211] p-6 shadow-2xl text-center">
            <h3 className="font-display text-3xl font-bold text-[#FFD0CB]">
              City Model Failed to Load
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#E5CFCB]">
              {cityError}
            </p>
            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <button
                onClick={() => {
                  setCityError(null);
                  setModal('cities');
                }}
                className="flex-1 rounded-xl bg-[#F5A623] py-2.5 px-4 text-xs font-extrabold text-[#0C1712] hover:bg-[#FFB73B] cursor-pointer"
              >
                OPEN CITY SELECT
              </button>
              <button
                onClick={() => {
                  setCityError(null);
                  void handleSelectCity('default');
                }}
                className="flex-1 rounded-xl border border-white/20 bg-white/5 py-2.5 px-4 text-xs font-bold text-[#F7F3EA] hover:bg-white/15 cursor-pointer"
              >
                USE DEFAULT ROUTE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

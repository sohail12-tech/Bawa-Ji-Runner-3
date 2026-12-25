import { useEffect, useRef, useState } from 'react';
import {
  Check,
  MapPin,
  Play,
  RotateCcw,
  Upload,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AUDIO_SLOTS,
  AudioEventKey,
  CHARACTERS,
  CharacterId,
  CustomCityMeta,
  SavedData,
} from '../game/types';
import { AudioStatusInfo, GameAudioManager } from '../game/audioManager';
import {
  deleteCharacterModel,
  loadAllCityModelsMeta,
  loadCharacterModelRecord,
  saveCharacterModel,
  saveCityModel,
} from '../game/storage';
import { parseCityGlb } from '../game/cityLoader';

interface SettingsModalProps {
  save: SavedData;
  audio: GameAudioManager;
  onUpdateSave: (patch: Partial<SavedData>) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onCharacterModelChanged: (id: CharacterId) => void;
  onSelectCity: (
    cityId: string,
    override?: { rotationYDeg?: number; scaleMultiplier?: number },
  ) => Promise<{ ok: boolean; error?: string; meta?: CustomCityMeta }>;
  onOpenCharacterManager: () => void;
  onOpenCityManager: () => void;
  onClose: () => void;
}

export function SettingsModal({
  save,
  audio,
  onUpdateSave,
  onSelectCharacter,
  onCharacterModelChanged,
  onSelectCity,
  onOpenCharacterManager,
  onOpenCityManager,
  onClose,
}: SettingsModalProps) {
  const [statuses, setStatuses] = useState<AudioStatusInfo[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [glbMsg, setGlbMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [charGlbName, setCharGlbName] = useState<string | null>(null);
  const [cities, setCities] = useState<CustomCityMeta[]>([]);
  const [busyGlb, setBusyGlb] = useState(false);

  const activeUploadKeyRef = useRef<AudioEventKey | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const charGlbInputRef = useRef<HTMLInputElement | null>(null);
  const cityGlbInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setStatuses(audio.getSlotStatuses());
  }, [audio]);

  useEffect(() => {
    let active = true;
    loadCharacterModelRecord(save.selectedCharacter).then((rec) => {
      if (!active) return;
      setCharGlbName(rec?.fileName ?? null);
    });
    return () => {
      active = false;
    };
  }, [save.selectedCharacter]);

  useEffect(() => {
    let active = true;
    loadAllCityModelsMeta().then((list) => {
      if (!active) return;
      setCities(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleImportCharGlb = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.glb') && !file.name.toLowerCase().endsWith('.gltf')) {
      setGlbMsg({ text: 'Please select a .glb or .gltf character file.', isError: true });
      return;
    }
    setBusyGlb(true);
    try {
      const buffer = await file.arrayBuffer();
      await saveCharacterModel(save.selectedCharacter, file.name, buffer);
      setCharGlbName(file.name);
      onCharacterModelChanged(save.selectedCharacter);
      const charName = CHARACTERS.find((c) => c.id === save.selectedCharacter)?.name ?? 'Character';
      setGlbMsg({ text: `Loaded "${file.name}" onto ${charName}.` });
    } catch {
      setGlbMsg({ text: 'Could not load the selected character GLB file.', isError: true });
    } finally {
      setBusyGlb(false);
    }
  };

  const handleResetCharGlb = async () => {
    setBusyGlb(true);
    await deleteCharacterModel(save.selectedCharacter);
    setCharGlbName(null);
    onCharacterModelChanged(save.selectedCharacter);
    const charName = CHARACTERS.find((c) => c.id === save.selectedCharacter)?.name ?? 'Character';
    setGlbMsg({ text: `Restored built-in model for ${charName}.` });
    setBusyGlb(false);
  };

  const handleImportCityGlb = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.glb')) {
      setGlbMsg({ text: 'Please select a binary .glb city file.', isError: true });
      return;
    }
    setBusyGlb(true);
    try {
      const buffer = await file.arrayBuffer();
      const id = `city_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const parsed = await parseCityGlb(buffer, file.name, id);
      const meta = parsed.meta;
      parsed.dispose();
      await saveCityModel({ id, meta, buffer });
      setCities((prev) => [meta, ...prev]);
      const res = await onSelectCity(id, {
        rotationYDeg: meta.rotationYDeg,
        scaleMultiplier: meta.scaleMultiplier,
      });
      if (res.ok) {
        setGlbMsg({ text: `Imported & activated city "${meta.name}".` });
      } else {
        setGlbMsg({ text: res.error || 'Could not activate imported city.', isError: true });
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Invalid .glb city file.';
      setGlbMsg({ text: `City GLB failed: ${reason}`, isError: true });
    } finally {
      setBusyGlb(false);
    }
  };

  const handleQuickCitySwitch = async (cityId: string, label: string) => {
    setBusyGlb(true);
    const res = await onSelectCity(cityId);
    if (res.ok) {
      setGlbMsg({ text: `Switched city to "${label}".` });
    } else {
      setGlbMsg({ text: res.error || `Failed to load "${label}".`, isError: true });
    }
    setBusyGlb(false);
  };

  const handleUploadTrigger = (key: AudioEventKey) => {
    activeUploadKeyRef.current = key;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const key = activeUploadKeyRef.current;
    e.target.value = '';
    if (!file || !key) return;
    const ok = await audio.setCustomClip(key, file);
    if (ok) {
      setStatuses(audio.getSlotStatuses());
      setStatusMsg(`Assigned "${file.name}" to ${key.replace(/_/g, ' ')}.`);
    } else {
      setStatusMsg('Could not decode audio file. Please use MP3, WAV, OGG, M4A, or AAC.');
    }
  };

  const handleResetSlot = async (key: AudioEventKey) => {
    await audio.resetClipToDefault(key);
    setStatuses(audio.getSlotStatuses());
    setStatusMsg(`Restored default audio for ${key.replace(/_/g, ' ')}.`);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#08100C]/92 p-3 sm:p-6">
      <div className="flex w-full max-w-3xl max-h-[92dvh] flex-col overflow-hidden rounded-2xl border border-[#F5A623]/25 bg-[#0F1E17] shadow-2xl">
        <div className="h-1.5 w-full pk-truck-stripe" />

        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-wide text-[#F7F3EA]">
              Settings · GLB & Audio
            </h2>
            <p className="text-xs text-[#C8D4CE]">
              Change character or city GLB models, sound levels, touch controls, and voice-over clips
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#F7F3EA] hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={charGlbInputRef}
          type="file"
          accept=".glb,.gltf"
          onChange={handleImportCharGlb}
          className="hidden"
        />
        <input
          ref={cityGlbInputRef}
          type="file"
          accept=".glb,model/gltf-binary"
          onChange={handleImportCityGlb}
          className="hidden"
        />

        <div className="pk-scroll flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Quick Character & City GLB Customizer */}
          <div className="rounded-xl border border-[#F5A623]/30 bg-[#12261D] p-4 space-y-3.5">
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <h3 className="font-display text-2xl font-bold text-[#F7F3EA]">
                Character & City GLB
              </h3>
              <span className="text-[11px] text-[#F5A623]">
                Switch or import your own 3D models easily
              </span>
            </div>

            {glbMsg && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                  glbMsg.isError
                    ? 'border-[#D93829]/50 bg-[#3B1714] text-[#FFD0CB]'
                    : 'border-[#16985E]/40 bg-[#0D1E17] text-[#F5A623]'
                }`}
              >
                {glbMsg.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Character GLB card */}
              <div className="rounded-xl border border-white/10 bg-[#0A140F] p-3.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserRound className="h-4 w-4 text-[#F5A623] shrink-0" />
                    <span className="text-sm font-bold text-[#F7F3EA] truncate">
                      Character · GLB
                    </span>
                  </div>
                  <button
                    onClick={onOpenCharacterManager}
                    className="text-[11px] font-semibold text-[#F5A623] hover:underline cursor-pointer shrink-0"
                  >
                    3D Preview
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {CHARACTERS.map((c) => {
                    const active = save.selectedCharacter === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => onSelectCharacter(c.id)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'bg-[#16985E] text-white'
                            : 'bg-white/8 text-[#C8D4CE] hover:bg-white/15'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        {c.name}
                      </button>
                    );
                  })}
                </div>

                <div className="text-[11px] text-[#9FB0A7] truncate">
                  Model: <span className="text-[#F7F3EA]">{charGlbName || 'Built-in Pakistani rig'}</span>
                </div>

                <div className="flex items-center gap-2 mt-auto">
                  <button
                    onClick={() => charGlbInputRef.current?.click()}
                    disabled={busyGlb}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F5A623] px-3 py-2 text-xs font-extrabold text-[#0C1712] hover:bg-[#FFB73B] disabled:opacity-60 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" /> Import Character GLB
                  </button>
                  {charGlbName && (
                    <button
                      onClick={handleResetCharGlb}
                      disabled={busyGlb}
                      aria-label="Reset character to built-in rig"
                      className="inline-flex items-center justify-center rounded-lg border border-white/15 p-2 text-[#C8D4CE] hover:bg-white/10 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* City GLB card */}
              <div className="rounded-xl border border-white/10 bg-[#0A140F] p-3.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="h-4 w-4 text-[#16985E] shrink-0" />
                    <span className="text-sm font-bold text-[#F7F3EA] truncate">
                      City · GLB
                    </span>
                  </div>
                  <button
                    onClick={onOpenCityManager}
                    className="text-[11px] font-semibold text-[#F5A623] hover:underline cursor-pointer shrink-0"
                  >
                    Align / Manage
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => handleQuickCitySwitch('default', 'Default Pakistani Route')}
                    disabled={busyGlb}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      save.selectedCityId === 'default'
                        ? 'bg-[#16985E] text-white'
                        : 'bg-white/8 text-[#C8D4CE] hover:bg-white/15'
                    }`}
                  >
                    {save.selectedCityId === 'default' && <Check className="h-3 w-3" />}
                    8-City Route
                  </button>
                  {cities.slice(0, 3).map((city) => {
                    const active = save.selectedCityId === city.id;
                    return (
                      <button
                        key={city.id}
                        onClick={() => handleQuickCitySwitch(city.id, city.name)}
                        disabled={busyGlb}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold truncate max-w-[130px] cursor-pointer ${
                          active
                            ? 'bg-[#16985E] text-white'
                            : 'bg-white/8 text-[#C8D4CE] hover:bg-white/15'
                        }`}
                      >
                        {active && <Check className="h-3 w-3 shrink-0" />}
                        <span className="truncate">{city.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="text-[11px] text-[#9FB0A7] truncate">
                  Active:{' '}
                  <span className="text-[#F7F3EA]">
                    {save.selectedCityId === 'default'
                      ? 'Default Pakistani Route'
                      : cities.find((c) => c.id === save.selectedCityId)?.name || 'Custom City GLB'}
                  </span>
                </div>

                <button
                  onClick={() => cityGlbInputRef.current?.click()}
                  disabled={busyGlb}
                  className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F5A623] px-3 py-2 text-xs font-extrabold text-[#0C1712] hover:bg-[#FFB73B] disabled:opacity-60 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" /> Import City GLB
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0A140F] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#F7F3EA]">Master Audio</span>
              <button
                onClick={() => onUpdateSave({ muted: !save.muted })}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                  save.muted ? 'bg-[#D93829] text-white' : 'bg-[#16985E] text-white'
                }`}
              >
                {save.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                {save.muted ? 'MUTED' : 'SOUND ON'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <label className="space-y-1.5">
                <div className="flex justify-between text-[#C8D4CE]">
                  <span>Voice-Over Volume</span>
                  <span className="tabular-nums text-[#F5A623]">
                    {Math.round(save.voiceVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.voiceVolume}
                  onChange={(e) => onUpdateSave({ voiceVolume: parseFloat(e.target.value) })}
                  className="w-full accent-[#F5A623]"
                />
              </label>

              <label className="space-y-1.5">
                <div className="flex justify-between text-[#C8D4CE]">
                  <span>Sound Effects (SFX)</span>
                  <span className="tabular-nums text-[#F5A623]">
                    {Math.round(save.soundVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.soundVolume}
                  onChange={(e) => onUpdateSave({ soundVolume: parseFloat(e.target.value) })}
                  className="w-full accent-[#16985E]"
                />
              </label>

              <label className="space-y-1.5">
                <div className="flex justify-between text-[#C8D4CE]">
                  <span>Dhol Beat Volume</span>
                  <span className="tabular-nums text-[#F5A623]">
                    {Math.round(save.musicVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.musicVolume}
                  onChange={(e) => onUpdateSave({ musicVolume: parseFloat(e.target.value) })}
                  className="w-full accent-[#16985E]"
                />
              </label>
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-[#F7F3EA]">
                  On-Screen Touch Buttons
                </div>
                <div className="text-xs text-[#9FB0A7]">
                  Helpful alongside mobile swipe gestures
                </div>
              </div>
              <button
                onClick={() =>
                  onUpdateSave({
                    showTouchControls: !save.showTouchControls,
                    controlsUserSet: true,
                  })
                }
                className={`rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer ${
                  save.showTouchControls ? 'bg-[#16985E] text-white' : 'bg-white/10 text-[#C8D4CE]'
                }`}
              >
                {save.showTouchControls ? 'SHOWN' : 'HIDDEN'}
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <h3 className="font-display text-2xl font-bold text-[#F7F3EA]">
                Voice-Over Mapping
              </h3>
              <span className="text-[11px] text-[#9FB0A7]">
                All 13 real voice-over clips synced with live English subtitles · Replace any slot anytime
              </span>
            </div>

            {statusMsg && (
              <div className="rounded-lg bg-[#162D23] border border-[#16985E]/40 px-3 py-2 text-xs text-[#F5A623]">
                {statusMsg}
              </div>
            )}

            <div className="space-y-2">
              {AUDIO_SLOTS.map((slot) => {
                const st = statuses.find((s) => s.key === slot.key);
                return (
                  <div
                    key={slot.key}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0A140F] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#F7F3EA]">
                        <span>{slot.label}</span>
                      </div>
                      <div className="text-[11px] text-[#F5A623] truncate">
                        {slot.transcript ? `${slot.transcript} · ` : ''}
                        <span className="text-[#B6C4BC]">{st?.sourceLabel ?? 'Loading…'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => audio.previewSlot(slot.key)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-[#F7F3EA] hover:bg-white/20 cursor-pointer"
                      >
                        <Play className="h-3 w-3" /> Play
                      </button>
                      <button
                        onClick={() => handleUploadTrigger(slot.key)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0D5C3A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#16985E] cursor-pointer"
                      >
                        <Upload className="h-3 w-3" /> Replace
                      </button>
                      {st?.isCustom && (
                        <button
                          onClick={() => handleResetSlot(slot.key)}
                          aria-label={`Reset ${slot.label}`}
                          className="inline-flex items-center justify-center rounded-lg border border-white/15 p-1.5 text-[#C8D4CE] hover:bg-white/10 cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useRef, useState } from 'react';
import { Check, RotateCcw, Upload, X } from 'lucide-react';
import {
  CHARACTERS,
  CharacterAnimState,
  CharacterId,
  ModelInspection,
} from '../game/types';
import { CharacterPreview } from './CharacterPreview';
import { deleteCharacterModel, saveCharacterModel } from '../game/storage';

interface CharacterSelectProps {
  selectedId: CharacterId;
  onSelect: (id: CharacterId) => void;
  onModelChanged: (id: CharacterId) => void;
  onClose: () => void;
}

const PREVIEW_ANIMS: { state: CharacterAnimState; label: string }[] = [
  { state: 'idle', label: 'Idle' },
  { state: 'run', label: 'Run' },
  { state: 'jump', label: 'Jump' },
  { state: 'slide', label: 'Slide' },
  { state: 'victory', label: 'Victory' },
];

export function CharacterSelect({
  selectedId,
  onSelect,
  onModelChanged,
  onClose,
}: CharacterSelectProps) {
  const [focusedId, setFocusedId] = useState<CharacterId>(selectedId);
  const [animState, setAnimState] = useState<CharacterAnimState>('run');
  const [reloadKey, setReloadKey] = useState(0);
  const [inspection, setInspection] = useState<ModelInspection | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const focusedChar = CHARACTERS.find((c) => c.id === focusedId) || CHARACTERS[0];

  const handleImportGlb = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.glb') && !file.name.toLowerCase().endsWith('.gltf')) {
      setStatusMessage('Please select a .glb or .gltf 3D character file.');
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      await saveCharacterModel(focusedId, file.name, buffer);
      setReloadKey((k) => k + 1);
      onModelChanged(focusedId);
      setStatusMessage(`Loaded "${file.name}" into ${focusedChar.name}'s slot.`);
    } catch {
      setStatusMessage('Could not read or store the selected 3D model.');
    }
  };

  const handleResetBuiltin = async () => {
    await deleteCharacterModel(focusedId);
    setReloadKey((k) => k + 1);
    onModelChanged(focusedId);
    setStatusMessage(`Restored built-in Pakistani rig for ${focusedChar.name}.`);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#08100C]/92 p-3 sm:p-6">
      <div className="relative flex w-full max-w-5xl max-h-[92dvh] flex-col overflow-hidden rounded-2xl border border-[#F5A623]/25 bg-[#0F1E17] shadow-2xl">
        <div className="h-1.5 w-full pk-truck-stripe" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#F7F3EA]">
              Character Select
            </h2>
            <p className="text-xs text-[#C8D4CE]">
              Four playable runners · Drag preview to rotate · Import your own .GLB / .GLTF models anytime
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close character select"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#F7F3EA] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="pk-scroll flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-5 p-4 sm:p-5">
          {/* 3D Preview Stage */}
          <div className="md:col-span-6 flex flex-col gap-3">
            <div className="relative h-[280px] sm:h-[330px] w-full overflow-hidden rounded-xl border border-[#F5A623]/20 bg-gradient-to-b from-[#173326] to-[#0B1712]">
              <CharacterPreview
                characterId={focusedId}
                animState={animState}
                reloadKey={reloadKey}
                onInspected={setInspection}
              />
              <div className="pointer-events-none absolute top-3 left-3">
                <div className="font-display text-2xl font-bold leading-none text-[#F7F3EA]">
                  {focusedChar.name}
                </div>
                <div className="text-xs text-[#F5A623]">{focusedChar.title} · {focusedChar.city}</div>
              </div>
              {selectedId === focusedId && (
                <div className="pointer-events-none absolute top-3 right-3 flex items-center gap-1 rounded-md bg-[#16985E] px-2.5 py-1 text-xs font-semibold text-white">
                  <Check className="h-3.5 w-3.5" /> Selected
                </div>
              )}
            </div>

            {/* Animation tester buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              {PREVIEW_ANIMS.map((a) => (
                <button
                  key={a.state}
                  onClick={() => setAnimState(a.state)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    animState === a.state
                      ? 'bg-[#F5A623] text-[#0C1712]'
                      : 'bg-white/8 text-[#D8E2DC] hover:bg-white/15'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>

            {/* Model Inspection & GLB Import Controls */}
            <div className="rounded-xl border border-white/10 bg-[#0A140F] p-3.5 text-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-semibold text-[#F7F3EA]">
                  {inspection?.source === 'glb'
                    ? `Custom GLB: ${inspection.fileName}`
                    : 'Built-In Articulated Pakistani Rig'}
                </span>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".glb,.gltf"
                    onChange={handleImportGlb}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 rounded-xl bg-[#F5A623] px-4 py-2 text-xs font-extrabold tracking-wide text-[#0C1712] hover:bg-[#FFB73B] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" /> IMPORT CHARACTER GLB
                  </button>
                  {inspection?.source === 'glb' && (
                    <button
                      onClick={handleResetBuiltin}
                      className="flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-[#E2E8E4] hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reset
                    </button>
                  )}
                </div>
              </div>

              {inspection && (
                <div className="text-[11px] leading-relaxed text-[#B6C4BC]">
                  <div>
                    Skeleton: <span className="text-[#F7F3EA]">{inspection.hasSkeleton ? `Yes (${inspection.boneCount} bones)` : 'No skeleton'}</span>
                    {' · '}
                    Meshes: <span className="text-[#F7F3EA]">{inspection.meshCount}</span>
                    {' · '}
                    Mode: <span className="text-[#F5A623]">
                      {inspection.animationMode === 'clips'
                        ? 'GLB Clips'
                        : inspection.animationMode === 'procedural_bones'
                        ? 'Bone Animation'
                        : 'Body Fallback'}
                    </span>
                  </div>
                  <div className="mt-1 text-[#99ABA2]">{inspection.notes}</div>
                </div>
              )}

              {statusMessage && (
                <div className="text-[11px] font-medium text-[#F5A623]">{statusMessage}</div>
              )}
            </div>
          </div>

          {/* 4 Selectable Character Cards */}
          <div className="md:col-span-6 flex flex-col justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CHARACTERS.map((char) => {
                const isFocused = focusedId === char.id;
                const isSelected = selectedId === char.id;
                return (
                  <div
                    key={char.id}
                    onClick={() => setFocusedId(char.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && setFocusedId(char.id)}
                    className={`flex flex-col justify-between rounded-xl border p-4 transition-colors cursor-pointer ${
                      isFocused
                        ? 'border-[#F5A623] bg-[#162C22]'
                        : 'border-white/10 bg-[#0B1712] hover:border-white/25'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-2xl font-bold text-[#F7F3EA]">
                          {char.name}
                        </span>
                        <span
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{ backgroundColor: char.accentColor }}
                        />
                      </div>
                      <div className="text-xs font-medium text-[#F5A623]">
                        {char.title}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#B6C4BC]">
                        {char.outfitSummary}
                      </p>
                    </div>

                    <div className="mt-4">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedId(char.id);
                          onSelect(char.id);
                        }}
                        className={`w-full rounded-lg py-2 px-3 text-xs font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                          isSelected
                            ? 'bg-[#16985E] text-white'
                            : 'bg-white/10 text-[#F7F3EA] hover:bg-[#F5A623] hover:text-[#0C1712]'
                        }`}
                      >
                        {isSelected ? 'SELECTED' : `SELECT ${char.name.toUpperCase()}`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
              <button
                onClick={onClose}
                className="rounded-xl bg-[#F5A623] px-6 py-2.5 font-display text-lg font-bold tracking-wide text-[#0C1712] hover:bg-[#FFB73B] transition-colors cursor-pointer whitespace-nowrap"
              >
                DONE
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

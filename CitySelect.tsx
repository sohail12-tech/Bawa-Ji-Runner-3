import { useEffect, useRef, useState } from 'react';
import {
  Check,
  MapPin,
  Minus,
  Plus,
  RotateCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CustomCityMeta } from '../game/types';
import {
  deleteCityModel,
  loadAllCityModelsMeta,
  saveCityModel,
  updateCityModelMeta,
} from '../game/storage';
import { parseCityGlb } from '../game/cityLoader';

interface CitySelectProps {
  selectedCityId: string;
  onSelectCity: (
    cityId: string,
    override?: { rotationYDeg?: number; scaleMultiplier?: number },
  ) => Promise<{ ok: boolean; error?: string; meta?: CustomCityMeta }>;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CitySelect({
  selectedCityId,
  onSelectCity,
  onClose,
}: CitySelectProps) {
  const [cities, setCities] = useState<CustomCityMeta[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [importing, setImporting] = useState(false);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    loadAllCityModelsMeta().then((list) => {
      if (!active) return;
      setCities(list);
      setLoadingList(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleImportCity = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    setStatusMessage(null);

    if (!file.name.toLowerCase().endsWith('.glb')) {
      setErrorMessage('Please select a valid binary .glb 3D city file from your device.');
      return;
    }

    setImporting(true);
    try {
      const buffer = await file.arrayBuffer();
      const id = `city_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      // Parse & validate with GLTFLoader (checks binary magic header, meshes, textures, road alignment)
      const parsed = await parseCityGlb(buffer, file.name, id);
      const meta = parsed.meta;
      parsed.dispose();

      await saveCityModel({ id, meta, buffer });
      setCities((prev) => [meta, ...prev]);

      // Automatically activate right away so the user immediately sees the real GLB world
      const res = await onSelectCity(id, {
        rotationYDeg: meta.rotationYDeg,
        scaleMultiplier: meta.scaleMultiplier,
      });
      if (res.ok) {
        setStatusMessage(
          `Imported & activated "${meta.name}" (${meta.meshCount} meshes, ${meta.textureCount} textures).${
            meta.corridorClear === false ? ' Tip: Tap Rotate 90° if buildings block the road.' : ''
          }`,
        );
      } else {
        setErrorMessage(res.error || 'Imported file could not be rendered in the 3D world.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid or unreadable .glb file.';
      setErrorMessage(`Could not import city GLB: ${msg}`);
    } finally {
      setImporting(false);
    }
  };

  const handleSelect = async (cityId: string, label: string) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setActivatingId(cityId);
    const res = await onSelectCity(cityId);
    setActivatingId(null);
    if (res.ok) {
      if (res.meta) {
        setCities((prev) => prev.map((c) => (c.id === cityId ? res.meta! : c)));
      }
      setStatusMessage(`Active 3D city set to "${label}".`);
    } else {
      setErrorMessage(res.error || `Failed to load "${label}" into the game engine.`);
    }
  };

  const handleTransform = async (
    city: CustomCityMeta,
    patch: { rotationYDeg?: number; scaleMultiplier?: number },
  ) => {
    setErrorMessage(null);
    const nextRot = ((patch.rotationYDeg ?? city.rotationYDeg ?? 0) % 360 + 360) % 360;
    const nextScale = Number(
      Math.max(0.25, Math.min(4, patch.scaleMultiplier ?? city.scaleMultiplier ?? 1)).toFixed(2),
    );
    setActivatingId(city.id);
    const updatedMeta = await updateCityModelMeta(city.id, {
      rotationYDeg: nextRot,
      scaleMultiplier: nextScale,
    });
    if (updatedMeta) {
      setCities((prev) => prev.map((c) => (c.id === city.id ? updatedMeta : c)));
    }
    if (selectedCityId === city.id) {
      const res = await onSelectCity(city.id, {
        rotationYDeg: nextRot,
        scaleMultiplier: nextScale,
      });
      if (res.ok && res.meta) {
        setCities((prev) => prev.map((c) => (c.id === city.id ? res.meta! : c)));
        setStatusMessage(`Updated "${city.name}" (${nextRot}°, ${nextScale}x).`);
      } else if (!res.ok) {
        setErrorMessage(res.error || 'Could not update city transform.');
      }
    } else {
      setStatusMessage(`Saved alignment for "${city.name}" (${nextRot}°, ${nextScale}x).`);
    }
    setActivatingId(null);
  };

  const handleDelete = async (city: CustomCityMeta) => {
    setErrorMessage(null);
    setStatusMessage(null);
    await deleteCityModel(city.id);
    setCities((prev) => prev.filter((c) => c.id !== city.id));
    if (selectedCityId === city.id) {
      await onSelectCity('default');
    }
    setStatusMessage(`Removed "${city.name}".`);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#08100C]/92 p-3 sm:p-6">
      <div className="relative flex w-full max-w-3xl max-h-[92dvh] flex-col overflow-hidden rounded-2xl border border-[#F5A623]/25 bg-[#0F1E17] shadow-2xl">
        <div className="h-1.5 w-full pk-truck-stripe" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#F7F3EA]">
              City Select
            </h2>
            <p className="text-xs text-[#C8D4CE]">
              Import a binary .GLB city model with textures — replaces the entire 3D game world
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close city select"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#F7F3EA] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="pk-scroll flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Import Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#F5A623]/30 bg-[#14291F] p-4">
            <div className="min-w-0">
              <div className="font-semibold text-sm text-[#F7F3EA]">
                Load City From Phone / Device Storage
              </div>
              <div className="text-xs text-[#B6C4BC] mt-0.5">
                Supports binary .glb files with embedded PBR textures. Auto-aligns the road and removes old train/crates.
              </div>
            </div>
            <div className="shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,model/gltf-binary"
                onChange={handleImportCity}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
                className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl bg-[#F5A623] px-5 py-2.5 text-xs font-extrabold tracking-wide text-[#0C1712] hover:bg-[#FFB73B] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                {importing ? 'IMPORTING...' : 'IMPORT CITY GLB'}
              </button>
            </div>
          </div>

          {/* Feedback messages */}
          {statusMessage && (
            <div className="rounded-lg border border-[#16985E]/40 bg-[#132B20] px-3.5 py-2 text-xs font-medium text-[#F5A623]">
              {statusMessage}
            </div>
          )}
          {errorMessage && (
            <div className="rounded-lg border border-[#D93829]/50 bg-[#3B1714] px-3.5 py-2 text-xs font-medium text-[#FFD0CB]">
              {errorMessage}
            </div>
          )}

          {/* Environments list */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold tracking-wider text-[#9FB0A7] uppercase">
              Environments
            </div>

            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-4 ${
                selectedCityId === 'default'
                  ? 'border-[#F5A623] bg-[#162C22]'
                  : 'border-white/10 bg-[#0A140F]'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#16985E] shrink-0" />
                  <span className="font-display text-2xl font-bold leading-none text-[#F7F3EA]">
                    Default Pakistani Route
                  </span>
                  {selectedCityId === 'default' && (
                    <span className="inline-flex items-center gap-1 rounded bg-[#16985E] px-2 py-0.5 text-[11px] font-semibold text-white">
                      <Check className="h-3 w-3" /> Active
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#B6C4BC]">
                  Lahore Station · Anarkali · Lahore Roads · Rawalpindi Saddar · Village · Chakwal Bazaar · Margalla Drive · Mountains
                </p>
              </div>

              <button
                onClick={() => handleSelect('default', 'Default Pakistani Route')}
                disabled={activatingId === 'default'}
                className={`shrink-0 rounded-lg px-5 py-2 text-xs font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCityId === 'default'
                    ? 'bg-[#16985E] text-white'
                    : 'bg-white/10 text-[#F7F3EA] hover:bg-[#F5A623] hover:text-[#0C1712]'
                }`}
              >
                {selectedCityId === 'default' ? 'SELECTED' : activatingId === 'default' ? 'LOADING...' : 'SELECT'}
              </button>
            </div>

            {loadingList ? (
              <div className="rounded-xl border border-white/10 bg-[#0A140F] p-5 text-center text-xs text-[#9FB0A7]">
                Loading saved cities…
              </div>
            ) : cities.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-[#0A140F] p-6 text-center text-xs text-[#9FB0A7]">
                No custom cities imported yet. Tap <strong className="text-[#F5A623]">IMPORT CITY GLB</strong> above to choose a .glb city file from your device storage.
              </div>
            ) : (
              cities.map((city) => {
                const isSelected = selectedCityId === city.id;
                const isActivating = activatingId === city.id;
                const rot = city.rotationYDeg ?? 0;
                const scale = city.scaleMultiplier ?? 1;
                return (
                  <div
                    key={city.id}
                    className={`flex flex-col gap-3 rounded-xl border p-4 ${
                      isSelected
                        ? 'border-[#F5A623] bg-[#162C22]'
                        : 'border-white/10 bg-[#0A140F]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <MapPin className="h-4 w-4 text-[#F5A623] shrink-0" />
                          <span className="font-display text-2xl font-bold leading-none text-[#F7F3EA] truncate">
                            {city.name}
                          </span>
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 rounded bg-[#16985E] px-2 py-0.5 text-[11px] font-semibold text-white">
                              <Check className="h-3 w-3" /> Active
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-[11px] text-[#B6C4BC] tabular-nums">
                          {city.fileName} · {formatBytes(city.sizeBytes)} · {city.meshCount} meshes · {city.materialCount} materials · {city.textureCount} textures
                        </div>
                        <div className="text-[11px] text-[#8FA298] tabular-nums">
                          Raw: {city.detectedWidth}×{city.detectedHeight}×{city.detectedLength}m
                          {' · '}
                          {city.roadAligned ? 'Road grounded to Y=0' : 'Centered at Y=0'}
                          {city.corridorClear === false ? ' · Buildings near center (try Rotate 90°)' : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleSelect(city.id, city.name)}
                          disabled={isActivating}
                          className={`rounded-lg px-5 py-2 text-xs font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                            isSelected
                              ? 'bg-[#16985E] text-white'
                              : 'bg-white/10 text-[#F7F3EA] hover:bg-[#F5A623] hover:text-[#0C1712]'
                          }`}
                        >
                          {isSelected ? 'SELECTED' : isActivating ? 'LOADING...' : 'SELECT'}
                        </button>
                        <button
                          onClick={() => handleDelete(city)}
                          aria-label={`Remove ${city.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#C8D4CE] hover:bg-[#D93829] hover:text-white hover:border-[#D93829] transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Road Alignment Fine-Tuning (Rotate / Scale) */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10 text-[11px]">
                      <span className="text-[#9FB0A7]">Alignment:</span>
                      <button
                        onClick={() => handleTransform(city, { rotationYDeg: rot + 90 })}
                        disabled={isActivating}
                        className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[#F7F3EA] hover:bg-white/15 cursor-pointer"
                      >
                        <RotateCw className="h-3 w-3 text-[#F5A623]" /> Rotate 90° ({rot}°)
                      </button>
                      <div className="inline-flex items-center rounded-md border border-white/15 bg-white/5">
                        <button
                          onClick={() =>
                            handleTransform(city, { scaleMultiplier: Math.max(0.25, scale - 0.25) })
                          }
                          disabled={isActivating}
                          aria-label="Decrease scale"
                          className="px-2 py-1 text-[#F7F3EA] hover:bg-white/15 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2 tabular-nums text-[#F5A623]">{scale}x</span>
                        <button
                          onClick={() =>
                            handleTransform(city, { scaleMultiplier: Math.min(4, scale + 0.25) })
                          }
                          disabled={isActivating}
                          aria-label="Increase scale"
                          className="px-2 py-1 text-[#F7F3EA] hover:bg-white/15 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-end pt-2 border-t border-white/10">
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
  );
}

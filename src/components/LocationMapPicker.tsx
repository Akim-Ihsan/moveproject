import { useEffect, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import {
  ExternalLink,
  GraduationCap,
  LocateFixed,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { MADIUN_VILLAGE_PRESETS } from '../data/portalDefaults';

const SMKN1_GEGER_HUB = {
  lat: -7.696375,
  lng: 111.517137,
};

const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

export interface LocationMapPickerProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (lat: number | null, lng: number | null) => void;
  onSelectVillage?: (villageShort: string) => void;
  hubLat?: number;
  hubLng?: number;
  hubLabel?: string;
  compact?: boolean;
  readOnly?: boolean;
  pinLabel?: string;
}

function PickerCameraController({
  targetLat,
  targetLng,
  panTrigger,
}: {
  targetLat: number | null;
  targetLng: number | null;
  panTrigger: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map || targetLat === null || targetLng === null || panTrigger === 0) return;
    map.panTo({ lat: targetLat, lng: targetLng });
    const currentZoom = map.getZoom() ?? 13;
    if (currentZoom < 15) {
      map.setZoom(15);
    }
  }, [map, targetLat, targetLng, panTrigger]);

  return null;
}

function PickerMapErrorOverlay() {
  const status = useApiLoadingStatus();
  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="absolute inset-0 z-10 bg-[#FAF8FF]/95 flex flex-col items-center justify-center p-4 text-center">
        <MapPin className="w-6 h-6 text-[#6D28D9] mb-1.5" />
        <p className="text-xs font-bold text-[#1A1033]">
          Peta Google Maps tidak dapat dimuat saat ini.
        </p>
        <p className="text-[11px] text-[#5D5475] max-w-xs mt-0.5">
          Gunakan pilihan Desa Preset atau tombol Lokasi Saya (GPS) untuk tetap mencatat titik lokasi Anda.
        </p>
      </div>
    );
  }
  return null;
}

export function LocationMapPicker({
  latitude,
  longitude,
  onChange,
  onSelectVillage,
  hubLat = SMKN1_GEGER_HUB.lat,
  hubLng = SMKN1_GEGER_HUB.lng,
  hubLabel = 'SMKN 1 Geger',
  compact = false,
  readOnly = false,
  pinLabel = 'Titik Lokasi Layanan',
}: LocationMapPickerProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [locating, setLocating] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [panTrigger, setPanTrigger] = useState(0);

  const hasPin =
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude);

  const handleMapClick = (ev: MapMouseEvent) => {
    if (readOnly) return;
    const latLng = ev.detail.latLng;
    if (!latLng) return;
    const nextLat = Number(latLng.lat.toFixed(6));
    const nextLng = Number(latLng.lng.toFixed(6));
    onChange(nextLat, nextLng);
    setGpsStatus('Titik pin berhasil ditandai di peta. Geser pin untuk menyesuaikan posisi akurat.');
  };

  const handleMarkerDragEnd = (ev: { latLng?: { lat: () => number; lng: () => number } | null }) => {
    if (readOnly || !ev.latLng) return;
    const nextLat = Number(ev.latLng.lat().toFixed(6));
    const nextLng = Number(ev.latLng.lng().toFixed(6));
    onChange(nextLat, nextLng);
    setGpsStatus('Posisi pin diperbarui.');
  };

  const handleVillageChange = (villageLabel: string) => {
    const preset = MADIUN_VILLAGE_PRESETS.find((v) => v.label === villageLabel);
    if (!preset) return;
    onChange(preset.lat, preset.lng);
    onSelectVillage?.(preset.villageShort);
    setPanTrigger((n) => n + 1);
    setGpsStatus(`Titik diarahkan ke ${preset.label}. Klik peta atau geser pin untuk titik tepat rumah/lokasi.`);
  };

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Perangkat/browser belum mendukung GPS otomatis. Silakan klik langsung pada peta.');
      return;
    }
    setLocating(true);
    setGpsStatus(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        onChange(nextLat, nextLng);
        setPanTrigger((n) => n + 1);
        setLocating(false);
        setGpsStatus('Lokasi GPS Anda berhasil ditandai pada peta.');
      },
      () => {
        setLocating(false);
        setGpsStatus('Izin lokasi ditolak atau GPS tidak aktif. Silakan klik langsung pada peta atau pilih Desa Preset.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const mapHeightClass = readOnly
    ? 'h-[200px]'
    : compact
    ? 'h-[220px]'
    : 'h-[250px] sm:h-[280px]';

  const defaultCenter = hasPin
    ? { lat: latitude as number, lng: longitude as number }
    : { lat: hubLat, lng: hubLng };

  return (
    <div className="rounded-2xl border border-[#D8CBF5] bg-[#FAF8FF] overflow-hidden">
      {/* Top Bar: Instructions + Quick Controls */}
      {!readOnly && (
        <div className="p-3 sm:p-3.5 border-b border-[#E5DDF7] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-[#6D28D9] text-white inline-flex items-center justify-center shrink-0">
                <MapPin className="w-3.5 h-3.5" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-[#1A1033] leading-tight">
                  Tandai Titik Lokasi di Peta (Tag Map)
                </p>
                <p className="text-[11px] text-[#5D5475]">
                  Klik langsung pada peta, geser pin ungu, pilih desa, atau pakai GPS perangkat Anda.
                </p>
              </div>
            </div>
            {hasPin && (
              <button
                type="button"
                onClick={() => {
                  onChange(null, null);
                  setGpsStatus(null);
                }}
                className="min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#DCD6EE] hover:border-rose-300 text-[11px] font-semibold text-[#57506B] hover:text-rose-700 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Pin</span>
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <select
              aria-label="Pilih Desa Preset Kab. Madiun"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handleVillageChange(e.target.value);
              }}
              className="flex-1 min-h-[38px] rounded-xl border border-[#D8CBF5] bg-white px-3 text-xs font-medium text-[#1A1033] focus:outline-none focus:border-[#6D28D9]"
            >
              <option value="">Pilih Desa Cepat (Kab. Madiun)...</option>
              {MADIUN_VILLAGE_PRESETS.map((v) => (
                <option key={v.label} value={v.label}>
                  {v.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleUseMyGps}
              disabled={locating}
              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-xs font-bold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>{locating ? 'Mencari GPS...' : 'Lokasi Saya (GPS)'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Interactive Google Map Canvas */}
      <div className={`relative w-full ${mapHeightClass} bg-[#EFE8FD]`}>
        {!apiKey ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
            <MapPin className="w-6 h-6 text-[#6D28D9] mb-1.5" />
            <p className="text-xs font-bold text-[#1A1033]">
              Peta interaktif memerlukan Google Maps API Key.
            </p>
            <p className="text-[11px] text-[#5D5475] max-w-xs mt-0.5">
              Anda tetap bisa memilih Desa Cepat atau menekan Lokasi Saya (GPS) di atas.
            </p>
          </div>
        ) : (
          <APIProvider apiKey={apiKey} language="id" region="ID" libraries={['marker']}>
            <PickerMapErrorOverlay />
            <GoogleMap
              className="w-full h-full"
              defaultCenter={defaultCenter}
              defaultZoom={hasPin ? 15 : 13}
              mapId="DEMO_MAP_ID"
              gestureHandling="cooperative"
              streetViewControl={false}
              fullscreenControl={false}
              mapTypeControl={true}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              onClick={handleMapClick}
            >
              <PickerCameraController
                targetLat={latitude}
                targetLng={longitude}
                panTrigger={panTrigger}
              />

              {/* Reference Hub Marker: SMKN 1 Geger */}
              <AdvancedMarker
                position={{ lat: hubLat, lng: hubLng }}
                title={`Pusat MOVE · ${hubLabel}`}
                zIndex={10}
              >
                <div className="flex flex-col items-center pointer-events-none select-none">
                  <span className="px-1.5 py-0.5 rounded bg-[#171326]/90 border border-[#F59E0B] text-[9px] font-bold text-[#FCD34D] whitespace-nowrap shadow-xs mb-0.5">
                    {hubLabel}
                  </span>
                  <span className="w-6 h-6 rounded-full bg-[#D97706] border-2 border-white shadow flex items-center justify-center text-white">
                    <GraduationCap className="w-3 h-3" />
                  </span>
                </div>
              </AdvancedMarker>

              {/* Tagged Location Purple Pin */}
              {hasPin && (
                <AdvancedMarker
                  position={{ lat: latitude as number, lng: longitude as number }}
                  title={pinLabel}
                  draggable={!readOnly}
                  onDragEnd={handleMarkerDragEnd}
                  zIndex={30}
                >
                  <Pin
                    background="#6D28D9"
                    borderColor="#3B0764"
                    glyphColor="#FFFFFF"
                    scale={1.2}
                  />
                </AdvancedMarker>
              )}
            </GoogleMap>
          </APIProvider>
        )}
      </div>

      {/* Bottom Live Coordinate Readout Bar */}
      <div className="px-3.5 py-2.5 bg-white border-t border-[#E5DDF7] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        {hasPin ? (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-[#7C3AED] ring-2 ring-[#DDD6FE] shrink-0"
              />
              <span className="font-bold text-[#4C1D95] truncate">
                Pin Tertandai:
              </span>
              <span className="font-mono-num font-semibold text-[#1A1033]">
                {(latitude as number).toFixed(6)}, {(longitude as number).toFixed(6)}
              </span>
            </div>
            <a
              href={`https://www.google.com/maps?q=${latitude},${longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[#6D28D9] hover:text-[#4C1D95] shrink-0"
            >
              <span>Buka di G Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </>
        ) : (
          <span className="text-[#6B6086]">
            {gpsStatus || 'Belum ada pin dipilih — klik area rumah/lokasi Anda pada peta di atas.'}
          </span>
        )}
      </div>

      {!readOnly && gpsStatus && hasPin && (
        <div className="px-3.5 py-1.5 bg-[#F5F0FF] border-t border-[#ECE5F9] text-[11px] font-medium text-[#5B21B6]">
          {gpsStatus}
        </div>
      )}
    </div>
  );
}

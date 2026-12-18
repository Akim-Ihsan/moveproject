import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  ArrowRight,
  ExternalLink,
  GraduationCap,
  LocateFixed,
  MapPin,
  Users,
  Wrench,
} from 'lucide-react';
import type { OfficialMoveStory } from '../data/officialMoveFront';
import { formatRupiah } from '../types/move';

export interface MoveMapLocationItem {
  id: string;
  storyId: string;
  location: string;
  partnerName: string;
  departmentCode: string;
  departmentName: string;
  groupLabel?: string;
  teamMembersLabel?: string;
  serviceLabel: string;
  dateLabel: string;
  studentsCount: number;
  supervisorName: string;
  beneficiariesCount: number;
  serviceFeeIdr?: number;
  partsCostIdr?: number;
  estimatedValueIdr: number;
  latitude: number | null;
  longitude: number | null;
  storyRef: OfficialMoveStory;
}

export interface MoveMapHubConfig {
  name: string;
  shortLabel: string;
  badgeLabel: string;
  address: string;
  lat: number;
  lng: number;
}

interface MoveLocationsMapProps {
  locations: MoveMapLocationItem[];
  hubConfig?: MoveMapHubConfig;
  onOpenStory: (story: OfficialMoveStory) => void;
}

interface GeoLocationItem extends MoveMapLocationItem {
  latitude: number;
  longitude: number;
}

const DEFAULT_HUB: MoveMapHubConfig = {
  name: 'SMK Negeri 1 Geger',
  shortLabel: 'SMKN 1 GEGER',
  badgeLabel: 'Pusat MOVE',
  address: 'Jl. Raya Nglandung, Kec. Geger, Kab. Madiun, Jawa Timur',
  lat: -7.696375,
  lng: 111.517137,
};

const SCHOOL_HUB_ID = 'hub-smkn1-geger';
const MADIUN_CENTER = { lat: -7.724, lng: 111.55 };
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

function MapBoundsController({
  boundsKey,
  points,
  hubPosition,
  resetTick,
  focusHubTick,
}: {
  boundsKey: string;
  points: Array<{ lat: number; lng: number }>;
  hubPosition: { lat: number; lng: number };
  resetTick: number;
  focusHubTick: number;
}) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');

  useEffect(() => {
    if (!map || !coreLib || points.length === 0) return;

    if (points.length === 1) {
      map.panTo(points[0]);
      map.setZoom(14);
      return;
    }

    const bounds = new coreLib.LatLngBounds();
    for (const pt of points) {
      bounds.extend(pt);
    }
    map.fitBounds(bounds, { top: 64, right: 52, bottom: 52, left: 52 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, coreLib, boundsKey, resetTick]);

  useEffect(() => {
    if (!map || focusHubTick === 0) return;
    map.panTo(hubPosition);
    map.setZoom(14);
  }, [map, focusHubTick, hubPosition]);

  return null;
}

function Smkn1GegerHubMarker({
  hub,
  isSelected,
  onSelect,
  onClose,
  totalVillages,
  totalUnits,
  totalValueIdr,
}: {
  hub: MoveMapHubConfig;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  totalVillages: number;
  totalUnits: number;
  totalValueIdr: number;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: hub.lat, lng: hub.lng }}
        title={`${hub.badgeLabel} ${hub.name} — ${hub.address}`}
        zIndex={60}
        onClick={onSelect}
      >
        <div className="flex flex-col items-center cursor-pointer select-none group">
          {/* Always-visible high-contrast school hub label */}
          <div
            className={`px-2.5 py-1 rounded-lg border-2 shadow-md transition-transform group-hover:scale-105 ${
              isSelected
                ? 'bg-[#D97706] border-[#171326] text-white scale-105'
                : 'bg-[#171326] border-[#F59E0B] text-white'
            }`}
          >
            <div className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#FCD34D] leading-none text-center">
              {hub.badgeLabel}
            </div>
            <div className="text-[11px] font-extrabold tracking-tight leading-tight whitespace-nowrap text-center">
              {hub.shortLabel}
            </div>
          </div>

          {/* Hub icon badge + pulsing beacon */}
          <div className="relative mt-1 flex items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute w-11 h-11 rounded-full bg-[#F59E0B]/30 animate-ping"
            />
            <span className="relative w-9 h-9 rounded-full bg-[#D97706] border-[3px] border-white shadow-lg flex items-center justify-center text-white">
              <GraduationCap className="w-4 h-4" />
            </span>
          </div>

          {/* Sharp pointer stem */}
          <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[8px] border-t-[#D97706] -mt-0.5 drop-shadow-xs" />
        </div>
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={310} onCloseClick={onClose}>
          <div className="p-1 text-[#202124] min-w-[240px]">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#FFF7E6] border border-[#FDE68A] text-[10px] font-extrabold uppercase tracking-wider text-[#B45309] mb-1.5">
              <GraduationCap className="w-3 h-3" />
              <span>{hub.badgeLabel}</span>
            </div>

            <h4 className="text-sm font-extrabold text-[#171326] leading-snug mb-1">
              {hub.name}
            </h4>
            <p className="text-xs text-[#4B5563] leading-relaxed mb-2.5">
              {hub.address}
            </p>

            <div className="grid grid-cols-3 gap-2 py-2 border-y border-[#EFEFEF] text-[11px] mb-2.5">
              <div>
                <p className="text-[#6B7280]">Sebaran</p>
                <p className="font-bold text-[#171326] font-mono-num">{totalVillages} desa</p>
              </div>
              <div>
                <p className="text-[#6B7280]">Dilayani</p>
                <p className="font-bold text-[#171326] font-mono-num">{totalUnits} unit</p>
              </div>
              <div>
                <p className="text-[#6B7280]">Nilai Gratis</p>
                <p className="font-bold text-[#6D28D9] font-mono-num">
                  {formatRupiah(totalValueIdr)}
                </p>
              </div>
            </div>

            <p className="text-[11px] text-[#5F6368] mb-3">
              Titik keberangkatan tim siswa &amp; guru pembimbing MOVE melayani masyarakat secara
              100% gratis.
            </p>

            <div className="flex items-center justify-between gap-2 pt-1">
              <a
                href={`https://www.google.com/maps?q=${hub.lat},${hub.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#B45309] hover:text-[#92400E]"
              >
                <span>Buka {hub.shortLabel} di G Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function PurpleServiceMarker({
  item,
  isSelected,
  onSelect,
  onClose,
  onOpenStory,
}: {
  item: GeoLocationItem;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  onOpenStory: (story: OfficialMoveStory) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: item.latitude, lng: item.longitude }}
        title={`${item.location} — ${item.groupLabel || item.departmentCode} (${item.beneficiariesCount} motor)`}
        zIndex={isSelected ? 40 : 10}
        onClick={onSelect}
      >
        <Pin
          background={isSelected ? '#4C1D95' : '#7C3AED'}
          borderColor={isSelected ? '#2E1065' : '#5B21B6'}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1.05}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={310}
          onCloseClick={onClose}
        >
          <div className="p-1 text-[#202124] min-w-[240px]">
            <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
              <span className="font-bold text-[#6D28D9]">
                {item.departmentCode} · {item.groupLabel || item.departmentName}
              </span>
              <span className="text-[#6B7280] font-mono-num">{item.dateLabel}</span>
            </div>

            <h4 className="text-sm font-extrabold text-[#171326] leading-snug mb-1">
              {item.location}
            </h4>

            <p className="text-xs text-[#4B5563] leading-relaxed mb-1">
              {item.serviceLabel}
            </p>
            <p className="text-[11px] text-[#5F6368] mb-2.5">
              Pelanggan: <strong className="text-[#202124]">{item.partnerName}</strong>
            </p>

            <div className="grid grid-cols-3 gap-2 py-2 border-y border-[#ECE8F8] text-[11px] mb-2.5">
              <div>
                <p className="text-[#6B7280]">Tim Siswa</p>
                <p className="font-bold text-[#171326] font-mono-num">{item.studentsCount} murid</p>
              </div>
              <div>
                <p className="text-[#6B7280]">Dilayani</p>
                <p className="font-bold text-[#171326] font-mono-num">
                  {item.beneficiariesCount} {item.departmentCode === 'TSM' ? 'motor' : 'warga'}
                </p>
              </div>
              <div>
                <p className="text-[#6B7280]">Nilai Gratis</p>
                <p className="font-bold text-[#6D28D9] font-mono-num">
                  {formatRupiah(item.estimatedValueIdr)}
                </p>
              </div>
            </div>

            {item.serviceFeeIdr !== undefined && item.partsCostIdr !== undefined && (
              <p className="text-[11px] text-[#57506B] font-mono-num mb-2">
                Jasa {formatRupiah(item.serviceFeeIdr)} + Part {formatRupiah(item.partsCostIdr)}
              </p>
            )}

            {item.teamMembersLabel && (
              <p className="text-[11px] text-[#6B7280] mb-3 flex items-start gap-1">
                <Users className="w-3.5 h-3.5 text-[#7C3AED] shrink-0 mt-0.5" />
                <span>{item.teamMembersLabel}</span>
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <a
                href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#57506B] hover:text-[#171326]"
              >
                <span>Buka G Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => onOpenStory(item.storyRef)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <span>Detail Lokasi</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function MapLoadingOverlay() {
  const status = useApiLoadingStatus();

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="absolute inset-0 z-10 bg-[#FAF9FE]/95 flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-7 h-7 text-[#6D28D9] mb-2" />
        <p className="text-sm font-bold text-[#171326] mb-1">
          Peta Google Maps tidak dapat dimuat saat ini.
        </p>
        <p className="text-xs text-[#5F6368] max-w-md">
          Periksa koneksi internet atau kuota Google Maps API. Anda tetap dapat melihat daftar
          lengkap 9 titik desa dan tautan koordinat pada kartu di bawah ini.
        </p>
      </div>
    );
  }

  return null;
}

export function MoveLocationsMap({ locations, hubConfig, onOpenStory }: MoveLocationsMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const hub = hubConfig || DEFAULT_HUB;
  const hubPosition = useMemo(() => ({ lat: hub.lat, lng: hub.lng }), [hub.lat, hub.lng]);
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resetTick, setResetTick] = useState(0);
  const [focusHubTick, setFocusHubTick] = useState(0);

  const geoLocations = useMemo<GeoLocationItem[]>(
    () =>
      locations.filter(
        (loc): loc is GeoLocationItem =>
          typeof loc.latitude === 'number' &&
          Number.isFinite(loc.latitude) &&
          typeof loc.longitude === 'number' &&
          Number.isFinite(loc.longitude)
      ),
    [locations]
  );

  const groupLabels = useMemo(() => {
    const unique = new Set<string>();
    for (const loc of geoLocations) {
      if (loc.groupLabel) unique.add(loc.groupLabel);
    }
    return Array.from(unique).sort();
  }, [geoLocations]);

  const visibleLocations = useMemo(() => {
    if (groupFilter === 'ALL') return geoLocations;
    return geoLocations.filter((loc) => loc.groupLabel === groupFilter);
  }, [geoLocations, groupFilter]);

  useEffect(() => {
    if (
      selectedId &&
      selectedId !== SCHOOL_HUB_ID &&
      !visibleLocations.some((l) => l.id === selectedId)
    ) {
      setSelectedId(null);
    }
  }, [visibleLocations, selectedId]);

  const points = useMemo(
    () => [
      hubPosition,
      ...visibleLocations.map((l) => ({ lat: l.latitude, lng: l.longitude })),
    ],
    [hubPosition, visibleLocations]
  );

  const boundsKey = useMemo(
    () => points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|'),
    [points]
  );

  const totalUnits = useMemo(
    () => visibleLocations.reduce((sum, l) => sum + l.beneficiariesCount, 0),
    [visibleLocations]
  );

  const totalValueIdr = useMemo(
    () => visibleLocations.reduce((sum, l) => sum + l.estimatedValueIdr, 0),
    [visibleLocations]
  );

  const allTotalUnits = useMemo(
    () => geoLocations.reduce((sum, l) => sum + l.beneficiariesCount, 0),
    [geoLocations]
  );

  const allTotalValueIdr = useMemo(
    () => geoLocations.reduce((sum, l) => sum + l.estimatedValueIdr, 0),
    [geoLocations]
  );

  const handleResetView = useCallback(() => {
    setSelectedId(null);
    setResetTick((t) => t + 1);
  }, []);

  const handleFocusSchoolHub = useCallback(() => {
    setSelectedId(SCHOOL_HUB_ID);
    setFocusHubTick((t) => t + 1);
  }, []);

  if (geoLocations.length === 0) {
    return null;
  }

  return (
    <div className="bg-white border border-[#E8E4F3] rounded-2xl overflow-hidden shadow-xs mb-7">
      {/* Top Map Control & Legend Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#EFEBF8] bg-[#FAF9FE] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#171326]">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#7C3AED] text-white shrink-0">
              <MapPin className="w-3.5 h-3.5" />
            </span>
            <span>Peta Sebaran Layanan MOVE Terlaksana</span>
          </div>
          <span className="text-xs text-[#57506B] font-mono-num">
            {visibleLocations.length} titik desa · {totalUnits} unit motor ·{' '}
            <strong className="text-[#5B21B6]">{formatRupiah(totalValueIdr)}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {groupLabels.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => {
                  setGroupFilter('ALL');
                  setSelectedId(null);
                }}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  groupFilter === 'ALL'
                    ? 'bg-[#6D28D9] border-[#6D28D9] text-white'
                    : 'bg-white border-[#DCD6EE] text-[#4B5563] hover:border-[#7C3AED]'
                }`}
              >
                Semua ({geoLocations.length})
              </button>
              {groupLabels.map((label) => {
                const count = geoLocations.filter((l) => l.groupLabel === label).length;
                const active = groupFilter === label;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setGroupFilter(label);
                      setSelectedId(null);
                    }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#6D28D9] border-[#6D28D9] text-white'
                        : 'bg-white border-[#DCD6EE] text-[#4B5563] hover:border-[#7C3AED]'
                    }`}
                  >
                    {label} ({count})
                  </button>
                );
              })}
            </>
          )}
          <button
            type="button"
            onClick={handleFocusSchoolHub}
            title={`Fokus ke titik pusat ${hub.name}`}
            className="min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#FFF7E6] border border-[#F59E0B] text-[#B45309] hover:bg-[#FEF3C7] inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>{hub.shortLabel}</span>
          </button>
          <button
            type="button"
            onClick={handleResetView}
            title="Fokus ulang ke semua titik layanan"
            className="min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-[#DCD6EE] text-[#57506B] hover:border-[#7C3AED] hover:text-[#5B21B6] inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>Semua Titik</span>
          </button>
        </div>
      </div>

      {/* Interactive Google Map Canvas (Explicit non-zero height) */}
      <div className="relative w-full h-[400px] sm:h-[460px] bg-[#F3EFFD]">
        {!apiKey ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
            <Wrench className="w-7 h-7 text-[#6D28D9] mb-2" />
            <p className="text-sm font-bold text-[#171326] mb-1">
              Kunci Google Maps API belum dikonfigurasi.
            </p>
            <p className="text-xs text-[#5F6368] max-w-md">
              Tambahkan variabel lingkungan VITE_GOOGLE_MAPS_API_KEY untuk menampilkan peta
              interaktif sebaran {geoLocations.length} titik layanan MOVE.
            </p>
          </div>
        ) : (
          <APIProvider apiKey={apiKey} language="id" region="ID" libraries={['marker']}>
            <MapLoadingOverlay />
            <GoogleMap
              className="w-full h-full"
              defaultCenter={MADIUN_CENTER}
              defaultZoom={11}
              mapId="DEMO_MAP_ID"
              gestureHandling="cooperative"
              streetViewControl={false}
              mapTypeControl={true}
              fullscreenControl={true}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              onClick={() => setSelectedId(null)}
            >
              <MapBoundsController
                boundsKey={boundsKey}
                points={points}
                hubPosition={hubPosition}
                resetTick={resetTick}
                focusHubTick={focusHubTick}
              />

              {/* Prominent Center Hub Marker */}
              <Smkn1GegerHubMarker
                hub={hub}
                isSelected={selectedId === SCHOOL_HUB_ID}
                onSelect={() => setSelectedId(SCHOOL_HUB_ID)}
                onClose={() => setSelectedId(null)}
                totalVillages={geoLocations.length}
                totalUnits={allTotalUnits}
                totalValueIdr={allTotalValueIdr}
              />

              {/* Purple Markers: Executed Village Service Points */}
              {visibleLocations.map((item) => (
                <PurpleServiceMarker
                  key={item.id}
                  item={item}
                  isSelected={selectedId === item.id}
                  onSelect={() => setSelectedId(item.id)}
                  onClose={() => setSelectedId(null)}
                  onOpenStory={onOpenStory}
                />
              ))}
            </GoogleMap>
          </APIProvider>
        )}
      </div>

      {/* Bottom Interactive Legend Strip */}
      <div className="px-4 sm:px-5 py-2.5 bg-white border-t border-[#EFEBF8] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#57506B]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <button
            type="button"
            onClick={handleFocusSchoolHub}
            className="inline-flex items-center gap-1.5 font-semibold text-[#171326] hover:text-[#B45309] cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#D97706] text-white shrink-0"
            >
              <GraduationCap className="w-2.5 h-2.5" />
            </span>
            <span>
              {hub.badgeLabel}: {hub.shortLabel}
            </span>
          </button>

          <div className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block w-2.5 h-2.5 rounded-full bg-[#7C3AED] ring-2 ring-[#DDD6FE] shrink-0"
            />
            <span>Pin ungu: Titik desa layanan MOVE terlaksana (klik pin untuk detail)</span>
          </div>
        </div>
        <span className="font-mono-num text-[#6D28D9] font-semibold shrink-0">
          Kab. Madiun, Jawa Timur
        </span>
      </div>
    </div>
  );
}

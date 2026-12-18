import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  ImagePlus,
  Layers,
  LocateFixed,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  School,
  Sliders,
  Trash2,
} from 'lucide-react';
import { OFFICIAL_MOVE_ASSETS } from '../data/officialMoveFront';
import {
  DEFAULT_MOVE_STAGES,
  DEFAULT_PARTNER_SCHOOLS,
  DEFAULT_PORTAL_CONFIG,
  compressPhotoFileToDataUrl,
  parsePartnerSchools,
  parsePortalStages,
} from '../data/portalDefaults';
import { savePortalConfig } from '../lib/moveService';
import {
  GENERATED_ASSETS,
  SMKN1_GEGER_DEPARTMENTS,
  type EditableMoveStage,
  type EditablePartnerSchool,
  type PortalConfig,
  type UserProfile,
} from '../types/move';
import { MoveImage } from './MoveImage';

interface PortalControlPanelProps {
  profile: UserProfile;
  portalConfig: PortalConfig;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenPublicPortal: () => void;
}

type ControlSection = 'hero_about' | 'stages' | 'map_dept' | 'schools_footer';

const IMAGE_PRESETS = [
  { label: 'Foto Hero Resmi MOVE', value: OFFICIAL_MOVE_ASSETS.hero },
  { label: 'Foto Tentang MOVE', value: OFFICIAL_MOVE_ASSETS.tentang },
  { label: 'Dokumentasi Bangunsari', value: '/src/assets/move-official/dokumentasi/move_71af8bc87aba8168761a3e36.jpg' },
  { label: 'Dokumentasi Banjarsari Kulon', value: '/src/assets/move-official/dokumentasi/move_2e8a9a643206028591e16517.jpg' },
  { label: 'Dokumentasi Purworejo', value: '/src/assets/move-official/dokumentasi/move_1fabdc153add9668cf5ac086.webp' },
  { label: 'Logo SMKN 1 Geger', value: GENERATED_ASSETS.crest },
];

export function PortalControlPanel({
  profile,
  portalConfig,
  onRefresh,
  onNotify,
  onOpenPublicPortal,
}: PortalControlPanelProps) {
  const [section, setSection] = useState<ControlSection>('hero_about');
  const [draft, setDraft] = useState<PortalConfig>(portalConfig);
  const [stages, setStages] = useState<EditableMoveStage[]>(() => parsePortalStages(portalConfig));
  const [schools, setSchools] = useState<EditablePartnerSchool[]>(() =>
    parsePartnerSchools(portalConfig)
  );
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [locatingHub, setLocatingHub] = useState(false);

  // Sync local draft whenever Firestore portalConfig updates
  useEffect(() => {
    setDraft(portalConfig);
    setStages(parsePortalStages(portalConfig));
    setSchools(parsePartnerSchools(portalConfig));
  }, [portalConfig]);

  const handleUploadImage = async (
    file: File | undefined,
    fieldKey: 'heroImage' | 'aboutImage' | `school_${number}`
  ) => {
    if (!file) return;
    setUploadingField(fieldKey);
    try {
      const dataUrl = await compressPhotoFileToDataUrl(file, 920);
      if (fieldKey === 'heroImage') {
        setDraft((prev) => ({ ...prev, heroImage: dataUrl }));
      } else if (fieldKey === 'aboutImage') {
        setDraft((prev) => ({ ...prev, aboutImage: dataUrl }));
      } else if (fieldKey.startsWith('school_')) {
        const idx = Number(fieldKey.replace('school_', ''));
        setSchools((prev) => prev.map((s, i) => (i === idx ? { ...s, logo: dataUrl } : s)));
      }
      onNotify('Foto berhasil dikompresi. Klik "Simpan & Tayangkan" untuk menerapkan ke Web Publik.');
    } catch (err) {
      console.error(err);
      onNotify('Gagal memproses berkas gambar. Gunakan format JPG, PNG, atau WebP.');
    } finally {
      setUploadingField(null);
    }
  };

  const handleToggleDepartment = (code: string) => {
    setDraft((prev) => {
      const exists = prev.activeDepartments.includes(code);
      const next = exists
        ? prev.activeDepartments.filter((d) => d !== code)
        : [...prev.activeDepartments, code];
      return { ...prev, activeDepartments: next };
    });
  };

  const handleUseCurrentGpsForHub = () => {
    if (!navigator.geolocation) {
      onNotify('Browser tidak mendukung deteksi GPS otomatis.');
      return;
    }
    setLocatingHub(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDraft((prev) => ({
          ...prev,
          hubLat: Number(pos.coords.latitude.toFixed(6)),
          hubLng: Number(pos.coords.longitude.toFixed(6)),
        }));
        setLocatingHub(false);
        onNotify('Koordinat GPS berhasil diambil ke titik pusat sekolah.');
      },
      () => {
        setLocatingHub(false);
        onNotify('Izin lokasi ditolak atau GPS tidak tersedia.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleStageChange = (
    idx: number,
    key: keyof EditableMoveStage,
    value: string
  ) => {
    setStages((prev) => prev.map((st, i) => (i === idx ? { ...st, [key]: value } : st)));
  };

  const handleSchoolChange = (
    idx: number,
    key: keyof EditablePartnerSchool,
    value: string
  ) => {
    setSchools((prev) => prev.map((sc, i) => (i === idx ? { ...sc, [key]: value } : sc)));
  };

  const handleAddSchool = () => {
    setSchools((prev) => [
      ...prev,
      {
        id: `school_${Date.now()}`,
        name: 'SMK Mitra MOVE Baru',
        location: 'Kabupaten Madiun, Jawa Timur',
        program: 'Teknik Sepeda Motor (TSM)',
        logo: GENERATED_ASSETS.crest,
        website: 'https://smkn1geger.sch.id',
      },
    ]);
  };

  const handleRemoveSchool = (idx: number) => {
    setSchools((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleResetDefaults = () => {
    setDraft({
      ...DEFAULT_PORTAL_CONFIG,
      serviceRecordsSeeded: portalConfig.serviceRecordsSeeded,
    });
    setStages(DEFAULT_MOVE_STAGES);
    setSchools(DEFAULT_PARTNER_SCHOOLS);
    onNotify('Formulir dikembalikan ke bawaan awal. Klik "Simpan & Tayangkan" jika ingin menerapkan.');
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const cleanedSchools = schools.filter((s) => s.name.trim().length > 0);
      await savePortalConfig(profile, {
        heroEyebrow: draft.heroEyebrow,
        heroLine1: draft.heroLine1,
        heroLine2: draft.heroLine2,
        heroLine3: draft.heroLine3,
        heroDescription: draft.heroDescription,
        heroBadge: draft.heroBadge,
        heroImage: draft.heroImage,
        aboutHeading: draft.aboutHeading,
        aboutParagraph1: draft.aboutParagraph1,
        aboutParagraph2: draft.aboutParagraph2,
        aboutQuote: draft.aboutQuote,
        aboutImage: draft.aboutImage,
        hubName: draft.hubName,
        hubShortLabel: draft.hubShortLabel,
        hubBadgeLabel: draft.hubBadgeLabel,
        hubAddress: draft.hubAddress,
        hubLat: Number(draft.hubLat) || DEFAULT_PORTAL_CONFIG.hubLat,
        hubLng: Number(draft.hubLng) || DEFAULT_PORTAL_CONFIG.hubLng,
        activeDepartments:
          draft.activeDepartments.length > 0 ? draft.activeDepartments : ['TSM'],
        stagesJson: JSON.stringify(stages),
        partnerSchoolsJson: JSON.stringify(cleanedSchools),
        footerTagline: draft.footerTagline,
        footerCopyright: draft.footerCopyright,
        allowPublicRequests: draft.allowPublicRequests,
        serviceRecordsSeeded: portalConfig.serviceRecordsSeeded,
      });
      await onRefresh();
      onNotify('Perubahan Web Publik MOVE berhasil disimpan & langsung tayang!');
    } catch (err) {
      console.error('Save portal config error:', err);
      onNotify('Gagal menyimpan pengaturan web publik. Periksa koneksi atau hak akses Anda.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Sticky Control Header */}
      <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#5B21B6] mb-1">
            Kontrol Live Halaman Depan (smkn1geger.sch.id/move)
          </p>
          <h2 className="text-lg font-bold text-[#171326]">
            Sekali Edit di Workspace, Langsung Tayang di Web Publik
          </h2>
          <p className="text-xs text-[#57506B] mt-0.5">
            Atur teks Hero, foto utama, profil Tentang MOVE, 4 Tahapan, status 5 jurusan, titik pusat
            Google Maps, sekolah mitra, dan footer tanpa menyentuh kode.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#DCD6EE] hover:border-[#5B21B6] rounded-xl text-xs font-semibold text-[#57506B] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>
          <button
            type="button"
            onClick={onOpenPublicPortal}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#DCD6EE] hover:border-[#5B21B6] rounded-xl text-xs font-semibold text-[#171326] cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#5B21B6]" />
            <span>Lihat Web Publik</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 bg-[#5B21B6] hover:bg-[#4C1D95] disabled:opacity-60 text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan & Tayangkan'}</span>
          </button>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#EFEBF8] p-1.5 rounded-xl w-fit max-w-full">
        {(
          [
            { id: 'hero_about', label: 'Hero & Tentang', icon: Sliders },
            { id: 'stages', label: '4 Tahapan MOVE', icon: Layers },
            { id: 'map_dept', label: '5 Jurusan & Pusat Peta', icon: MapPin },
            { id: 'schools_footer', label: 'MOVE Terdekat & Footer', icon: School },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              section === tab.id
                ? 'bg-white text-[#171326] shadow-xs'
                : 'text-[#57506B] hover:text-[#171326]'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5 text-[#5B21B6]" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* SECTION 1: HERO & ABOUT */}
      {section === 'hero_about' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Hero Editor */}
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#171326] pb-3 border-b border-[#F1EEF9]">
              Bagian Hero (Tampilan Pertama)
            </h3>

            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">
                Label Atas (Eyebrow)
              </label>
              <input
                type="text"
                value={draft.heroEyebrow}
                onChange={(e) => setDraft((p) => ({ ...p, heroEyebrow: e.target.value }))}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">
                  Judul Baris 1
                </label>
                <input
                  type="text"
                  value={draft.heroLine1}
                  onChange={(e) => setDraft((p) => ({ ...p, heroLine1: e.target.value }))}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D97706] mb-1">
                  Baris 2 (Sorotan)
                </label>
                <input
                  type="text"
                  value={draft.heroLine2}
                  onChange={(e) => setDraft((p) => ({ ...p, heroLine2: e.target.value }))}
                  className="w-full min-h-[42px] rounded-lg border border-[#F59E0B] px-3 text-sm font-bold text-[#B45309]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">
                  Judul Baris 3
                </label>
                <input
                  type="text"
                  value={draft.heroLine3}
                  onChange={(e) => setDraft((p) => ({ ...p, heroLine3: e.target.value }))}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">
                Deskripsi Utama Hero
              </label>
              <textarea
                rows={3}
                value={draft.heroDescription}
                onChange={(e) => setDraft((p) => ({ ...p, heroDescription: e.target.value }))}
                className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">
                Caption Badge di Atas Foto Hero
              </label>
              <input
                type="text"
                value={draft.heroBadge}
                onChange={(e) => setDraft((p) => ({ ...p, heroBadge: e.target.value }))}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#F1EEF9]">
              <label className="block text-xs font-semibold text-[#171326]">Foto Utama Hero</label>
              <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#E8E4F3] bg-[#FAF9FE]">
                <MoveImage
                  src={draft.heroImage}
                  alt="Pratinjau Hero"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F3EFFD] hover:bg-[#E9E2FA] text-[#5B21B6] text-xs font-bold cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>
                    {uploadingField === 'heroImage' ? 'Mengompresi...' : 'Upload Foto Baru'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadImage(e.target.files?.[0], 'heroImage')}
                  />
                </label>
                <select
                  aria-label="Pilih preset foto hero"
                  value={IMAGE_PRESETS.some((p) => p.value === draft.heroImage) ? draft.heroImage : ''}
                  onChange={(e) => {
                    if (e.target.value) setDraft((p) => ({ ...p, heroImage: e.target.value }));
                  }}
                  className="min-h-[38px] rounded-lg border border-[#DCD6EE] px-2.5 text-xs bg-white"
                >
                  <option value="">-- Pilih Foto Bawaan --</option>
                  {IMAGE_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={draft.heroImage.startsWith('data:') ? '(Foto tersimpan dari upload)' : draft.heroImage}
                onChange={(e) => setDraft((p) => ({ ...p, heroImage: e.target.value }))}
                placeholder="Atau tempel URL gambar https://..."
                className="w-full min-h-[38px] rounded-lg border border-[#DCD6EE] px-3 text-xs text-[#57506B]"
              />
            </div>
          </div>

          {/* About Section Editor */}
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#171326] pb-3 border-b border-[#F1EEF9]">
              Bagian Tentang MOVE &amp; Kutipan
            </h3>

            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">
                Judul Bagian Tentang
              </label>
              <input
                type="text"
                value={draft.aboutHeading}
                onChange={(e) => setDraft((p) => ({ ...p, aboutHeading: e.target.value }))}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Paragraf 1</label>
              <textarea
                rows={4}
                value={draft.aboutParagraph1}
                onChange={(e) => setDraft((p) => ({ ...p, aboutParagraph1: e.target.value }))}
                className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Paragraf 2</label>
              <textarea
                rows={3}
                value={draft.aboutParagraph2}
                onChange={(e) => setDraft((p) => ({ ...p, aboutParagraph2: e.target.value }))}
                className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">
                Kutipan Sorotan (Quote)
              </label>
              <textarea
                rows={2}
                value={draft.aboutQuote}
                onChange={(e) => setDraft((p) => ({ ...p, aboutQuote: e.target.value }))}
                className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#F1EEF9]">
              <label className="block text-xs font-semibold text-[#171326]">Foto Tentang MOVE</label>
              <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#E8E4F3] bg-[#FAF9FE]">
                <MoveImage
                  src={draft.aboutImage}
                  alt="Pratinjau Tentang MOVE"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F3EFFD] hover:bg-[#E9E2FA] text-[#5B21B6] text-xs font-bold cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>
                    {uploadingField === 'aboutImage' ? 'Mengompresi...' : 'Upload Foto Baru'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadImage(e.target.files?.[0], 'aboutImage')}
                  />
                </label>
                <select
                  aria-label="Pilih preset foto tentang"
                  value={IMAGE_PRESETS.some((p) => p.value === draft.aboutImage) ? draft.aboutImage : ''}
                  onChange={(e) => {
                    if (e.target.value) setDraft((p) => ({ ...p, aboutImage: e.target.value }));
                  }}
                  className="min-h-[38px] rounded-lg border border-[#DCD6EE] px-2.5 text-xs bg-white"
                >
                  <option value="">-- Pilih Foto Bawaan --</option>
                  {IMAGE_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: 4 TAHAPAN MOVE */}
      {section === 'stages' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {stages.map((st, idx) => (
            <div
              key={st.order}
              className="bg-white border border-[#E8E4F3] rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#F1EEF9]">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#5B21B6] font-mono-num">
                  Tahap {st.order}
                </span>
                <span className="text-xs text-[#6B6380]">{st.title}</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                    Nama Tahap
                  </label>
                  <input
                    type="text"
                    value={st.title}
                    onChange={(e) => handleStageChange(idx, 'title', e.target.value)}
                    className="w-full min-h-[38px] rounded-lg border border-[#DCD6EE] px-3 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                    Subjudul Indonesia
                  </label>
                  <input
                    type="text"
                    value={st.indonesianTitle}
                    onChange={(e) => handleStageChange(idx, 'indonesianTitle', e.target.value)}
                    className="w-full min-h-[38px] rounded-lg border border-[#DCD6EE] px-3 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                  Ringkasan Kartu
                </label>
                <textarea
                  rows={2}
                  value={st.shortDesc}
                  onChange={(e) => handleStageChange(idx, 'shortDesc', e.target.value)}
                  className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                  Fokus Kegiatan
                </label>
                <textarea
                  rows={2}
                  value={st.focus}
                  onChange={(e) => handleStageChange(idx, 'focus', e.target.value)}
                  className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                  Bukti &amp; Luaran Siswa
                </label>
                <textarea
                  rows={2}
                  value={st.deliverable}
                  onChange={(e) => handleStageChange(idx, 'deliverable', e.target.value)}
                  className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                  Peran Guru &amp; Verifikasi
                </label>
                <textarea
                  rows={2}
                  value={st.verification}
                  onChange={(e) => handleStageChange(idx, 'verification', e.target.value)}
                  className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-xs"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SECTION 3: 5 JURUSAN & SCHOOL MAP HUB */}
      {section === 'map_dept' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Active Departments Toggle */}
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#171326]">
                Status Aktif 5 Jurusan SMKN 1 Geger
              </h3>
              <p className="text-xs text-[#57506B] mt-0.5">
                Centang jurusan yang aktif menjalankan MOVE tahun ini. Status ini langsung memperbarui
                label di Statistik Dampak &amp; menu Ajukan Layanan di Web Publik.
              </p>
            </div>

            <div className="space-y-2.5">
              {SMKN1_GEGER_DEPARTMENTS.map((dept) => {
                const checked = draft.activeDepartments.includes(dept.code);
                return (
                  <label
                    key={dept.code}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      checked
                        ? 'bg-[#F8F5FF] border-[#5B21B6]'
                        : 'bg-[#FAFAFC] border-[#E8E4F3] hover:border-[#C4B5FD]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleDepartment(dept.code)}
                      className="mt-0.5 h-4 w-4 accent-[#5B21B6] cursor-pointer"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#171326]">
                          {dept.code} — {dept.name}
                        </span>
                        <span
                          className={`text-[11px] font-bold ${
                            checked ? 'text-[#5B21B6]' : 'text-[#6B6380]'
                          }`}
                        >
                          {checked ? 'Aktif Tahun Ini' : 'Tahap Persiapan'}
                        </span>
                      </div>
                      <p className="text-xs text-[#57506B] mt-0.5">{dept.meta}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#F1EEF9]">
              <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FAF9FE] border border-[#E8E4F3] cursor-pointer">
                <div>
                  <span className="block text-xs font-bold text-[#171326]">
                    Aktifkan Formulir &ldquo;Ajukan Layanan Gratis&rdquo; di Web Publik
                  </span>
                  <span className="block text-[11px] text-[#57506B]">
                    Warga/UMKM dapat mengirim permintaan layanan langsung tanpa perlu login.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={draft.allowPublicRequests}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, allowPublicRequests: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#5B21B6] cursor-pointer shrink-0"
                />
              </label>
            </div>
          </div>

          {/* School Hub Google Maps Marker */}
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#171326]">
                  Titik Pusat Sekolah di Google Map
                </h3>
                <p className="text-xs text-[#57506B] mt-0.5">
                  Mengatur penanda pusat (amber/emas) SMKN 1 Geger yang selalu menonjol di Peta Sebaran
                  Layanan MOVE.
                </p>
              </div>
              <button
                type="button"
                onClick={handleUseCurrentGpsForHub}
                disabled={locatingHub}
                className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFF7E6] border border-[#F59E0B] text-[#B45309] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                <span>{locatingHub ? 'Mencari...' : 'GPS Saya'}</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">
                Nama Lengkap Sekolah (InfoWindow)
              </label>
              <input
                type="text"
                value={draft.hubName}
                onChange={(e) => setDraft((p) => ({ ...p, hubName: e.target.value }))}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">
                  Label Pin Singkat
                </label>
                <input
                  type="text"
                  value={draft.hubShortLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, hubShortLabel: e.target.value }))}
                  placeholder="SMKN 1 GEGER"
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">
                  Badge Pin Atas
                </label>
                <input
                  type="text"
                  value={draft.hubBadgeLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, hubBadgeLabel: e.target.value }))}
                  placeholder="Pusat MOVE"
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">
                Alamat Lengkap Sekolah
              </label>
              <input
                type="text"
                value={draft.hubAddress}
                onChange={(e) => setDraft((p) => ({ ...p, hubAddress: e.target.value }))}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">
                  Latitude (Garis Lintang)
                </label>
                <input
                  type="number"
                  step="0.000001"
                  value={draft.hubLat}
                  onChange={(e) => setDraft((p) => ({ ...p, hubLat: Number(e.target.value) }))}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">
                  Longitude (Garis Bujur)
                </label>
                <input
                  type="number"
                  step="0.000001"
                  value={draft.hubLng}
                  onChange={(e) => setDraft((p) => ({ ...p, hubLng: Number(e.target.value) }))}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: MOVE TERDEKAT & FOOTER */}
      {section === 'schools_footer' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#171326]">
                  Daftar Sekolah &ldquo;MOVE Terdekat&rdquo; ({schools.length})
                </h3>
                <p className="text-xs text-[#57506B]">
                  Tambahkan, ubah, atau hapus jaringan sekolah mitra MOVE yang tampil di bagian bawah
                  Web Publik.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddSchool}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#F3EFFD] hover:bg-[#E9E2FA] text-[#5B21B6] text-xs font-bold cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Sekolah Mitra</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {schools.map((sc, idx) => (
                <div
                  key={sc.id}
                  className="border border-[#E8E4F3] bg-[#FAF9FE] rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-lg bg-white border border-[#E8E4F3] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                        <MoveImage
                          src={sc.logo}
                          alt={sc.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <label className="text-[11px] font-bold text-[#5B21B6] hover:underline cursor-pointer">
                        {uploadingField === `school_${idx}` ? 'Mengompresi...' : 'Ganti Logo'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleUploadImage(e.target.files?.[0], `school_${idx}`)
                          }
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveSchool(idx)}
                      aria-label={`Hapus ${sc.name}`}
                      className="p-1.5 text-[#6B6380] hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                      Nama Sekolah
                    </label>
                    <input
                      type="text"
                      value={sc.name}
                      onChange={(e) => handleSchoolChange(idx, 'name', e.target.value)}
                      className="w-full min-h-[38px] rounded-lg border border-[#DCD6EE] bg-white px-3 text-xs font-semibold"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                        Lokasi
                      </label>
                      <input
                        type="text"
                        value={sc.location}
                        onChange={(e) => handleSchoolChange(idx, 'location', e.target.value)}
                        className="w-full min-h-[38px] rounded-lg border border-[#DCD6EE] bg-white px-3 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                        Program
                      </label>
                      <input
                        type="text"
                        value={sc.program}
                        onChange={(e) => handleSchoolChange(idx, 'program', e.target.value)}
                        className="w-full min-h-[38px] rounded-lg border border-[#DCD6EE] bg-white px-3 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                      Website (https://...)
                    </label>
                    <input
                      type="text"
                      value={sc.website}
                      onChange={(e) => handleSchoolChange(idx, 'website', e.target.value)}
                      className="w-full min-h-[38px] rounded-lg border border-[#DCD6EE] bg-white px-3 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer Settings */}
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#171326] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#5B21B6]" />
              <span>Identitas Footer Web Publik</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">
                  Tagline Footer
                </label>
                <input
                  type="text"
                  value={draft.footerTagline}
                  onChange={(e) => setDraft((p) => ({ ...p, footerTagline: e.target.value }))}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">
                  Teks Hak Cipta (Copyright)
                </label>
                <input
                  type="text"
                  value={draft.footerCopyright}
                  onChange={(e) => setDraft((p) => ({ ...p, footerCopyright: e.target.value }))}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Save Confirmation Strip */}
      <div className="bg-[#FAF9FE] border border-[#E8E4F3] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-[#57506B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Semua perubahan tersimpan aman di Firestore dan langsung terbaca oleh pengunjung Web Publik.
          </span>
        </p>
        <button
          type="submit"
          disabled={saving}
          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-5 py-2 bg-[#5B21B6] hover:bg-[#4C1D95] disabled:opacity-60 text-white rounded-xl text-xs font-bold cursor-pointer shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Menyimpan...' : 'Simpan & Tayangkan ke Web Publik'}</span>
        </button>
      </div>
    </form>
  );
}

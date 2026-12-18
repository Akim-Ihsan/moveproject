import React, { useEffect, useMemo, useState } from 'react';
import {
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  LocateFixed,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { OFFICIAL_MOVE_ASSETS, REAL_TSM_GROUPS } from '../data/officialMoveFront';
import {
  MADIUN_VILLAGE_PRESETS,
  buildBaselineFieldServiceRecords,
  compressPhotoFileToDataUrl,
} from '../data/portalDefaults';
import {
  createFieldServiceRecord,
  deleteFieldServiceRecord,
  seedRealTsmServiceRecords,
  updateFieldServiceRecord,
} from '../lib/moveService';
import { exportRowsToCsv } from '../lib/pdfExport';
import {
  SMKN1_GEGER_DEPARTMENTS,
  UserRole,
  formatRupiah,
  type FieldServiceRecord,
  type PortalConfig,
  type UserProfile,
} from '../types/move';
import { MoveImage } from './MoveImage';

export interface FieldServicePrefill {
  departmentCode: string;
  customerName: string;
  occupation?: string;
  serviceSummary: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string;
}

interface FieldServiceRecordsPanelProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  portalConfig: PortalConfig;
  serviceRecords: FieldServiceRecord[];
  prefillDraft?: FieldServicePrefill | null;
  onClearPrefill?: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenPublicPortal: () => void;
}

const PHOTO_PRESETS = [
  { label: 'Foto Hero MOVE', value: OFFICIAL_MOVE_ASSETS.hero },
  { label: 'Dokumentasi Bangunsari', value: '/src/assets/move-official/dokumentasi/move_71af8bc87aba8168761a3e36.jpg' },
  { label: 'Dokumentasi Ketawang', value: '/src/assets/move-official/dokumentasi/move_fb73294287514d2120899b74.jpg' },
  { label: 'Dokumentasi Banjarsari Kulon', value: '/src/assets/move-official/dokumentasi/move_2e8a9a643206028591e16517.jpg' },
  { label: 'Dokumentasi Purworejo', value: '/src/assets/move-official/dokumentasi/move_1fabdc153add9668cf5ac086.webp' },
  { label: 'Dokumentasi Bodag', value: '/src/assets/move-official/dokumentasi/move_10dc5523b899f180b183a001.jpg' },
];

export function FieldServiceRecordsPanel({
  profile,
  effectiveRole,
  portalConfig,
  serviceRecords,
  prefillDraft,
  onClearPrefill,
  onRefresh,
  onNotify,
  onOpenPublicPortal,
}: FieldServiceRecordsPanelProps) {
  const isLeadership = [
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN_SEKOLAH,
    UserRole.KEPALA_SEKOLAH,
    UserRole.WAKA_KURIKULUM,
  ].includes(effectiveRole);

  // Edit mode state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [locating, setLocating] = useState(false);

  // Form fields
  const [departmentCode, setDepartmentCode] = useState('TSM');
  const [groupNumber, setGroupNumber] = useState(1);
  const [groupLabel, setGroupLabel] = useState('Kelompok 1');
  const [studentsText, setStudentsText] = useState('Alwi Afdilah, Miqola Rendra P., Zakia Saputra');
  const [dateIso, setDateIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [customerName, setCustomerName] = useState('');
  const [occupation, setOccupation] = useState('Warga');
  const [vehicleType, setVehicleType] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [serviceSummary, setServiceSummary] = useState('Service & cuci sepeda motor gratis');
  const [villageShort, setVillageShort] = useState(MADIUN_VILLAGE_PRESETS[0].villageShort);
  const [address, setAddress] = useState(MADIUN_VILLAGE_PRESETS[0].address);
  const [latitude, setLatitude] = useState(MADIUN_VILLAGE_PRESETS[0].lat);
  const [longitude, setLongitude] = useState(MADIUN_VILLAGE_PRESETS[0].lng);
  const [checkpointCount, setCheckpointCount] = useState(6);
  const [serviceFeeIdr, setServiceFeeIdr] = useState(40000);
  const [partsCostIdr, setPartsCostIdr] = useState(0);
  const [storyId, setStoryId] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string>(OFFICIAL_MOVE_ASSETS.hero);
  const [notes, setNotes] = useState('');
  const [published, setPublished] = useState(true);

  // List filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');

  // Apply prefill from Mitra Request 1-click convert
  useEffect(() => {
    if (!prefillDraft) return;
    setEditingId(null);
    setDepartmentCode(prefillDraft.departmentCode || 'TSM');
    setCustomerName(prefillDraft.customerName || '');
    setOccupation(prefillDraft.occupation || 'Mitra Masyarakat');
    setServiceSummary(prefillDraft.serviceSummary || 'Layanan Vokasi Gratis MOVE');
    setVehicleType(
      prefillDraft.departmentCode === 'TSM'
        ? 'Sepeda Motor Warga'
        : prefillDraft.serviceSummary || 'Unit Layanan'
    );
    setNotes(prefillDraft.notes || '');
    const hasExactCoords =
      typeof prefillDraft.latitude === 'number' &&
      Number.isFinite(prefillDraft.latitude) &&
      typeof prefillDraft.longitude === 'number' &&
      Number.isFinite(prefillDraft.longitude);
    if (hasExactCoords) {
      setLatitude(prefillDraft.latitude as number);
      setLongitude(prefillDraft.longitude as number);
    }
    if (prefillDraft.address) {
      setAddress(prefillDraft.address);
      setVillageShort(prefillDraft.address.slice(0, 80));
      if (!hasExactCoords) {
        const matchedPreset = MADIUN_VILLAGE_PRESETS.find((v) =>
          prefillDraft.address.toLowerCase().includes(v.villageShort.split(',')[0].toLowerCase().replace('desa ', ''))
        );
        if (matchedPreset) {
          setLatitude(matchedPreset.lat);
          setLongitude(matchedPreset.lng);
        }
      }
    }
    setServiceFeeIdr(prefillDraft.departmentCode === 'TSM' ? 40000 : 150000);
    setPartsCostIdr(0);
    setPublished(true);
    onClearPrefill?.();
  }, [prefillDraft, onClearPrefill]);

  // Combine baseline + live Firestore records cleanly when not yet seeded
  const effectiveRows = useMemo<Array<FieldServiceRecord & { isBaselineOnly?: boolean }>>(() => {
    if (portalConfig.serviceRecordsSeeded) {
      return serviceRecords;
    }
    const baseline = buildBaselineFieldServiceRecords();
    const liveIds = new Set(serviceRecords.map((r) => r.id));
    return [
      ...serviceRecords,
      ...baseline.filter((b) => !liveIds.has(b.id)).map((b) => ({ ...b, isBaselineOnly: true })),
    ];
  }, [portalConfig.serviceRecordsSeeded, serviceRecords]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return effectiveRows.filter((r) => {
      if (deptFilter !== 'ALL' && r.departmentCode !== deptFilter) return false;
      if (!q) return true;
      return (
        r.customerName.toLowerCase().includes(q) ||
        r.villageShort.toLowerCase().includes(q) ||
        r.vehicleType.toLowerCase().includes(q) ||
        r.groupLabel.toLowerCase().includes(q) ||
        r.students.join(' ').toLowerCase().includes(q)
      );
    });
  }, [effectiveRows, deptFilter, searchQuery]);

  const summaryStats = useMemo(() => {
    const publishedRows = effectiveRows.filter((r) => r.published);
    const villages = new Set(publishedRows.map((r) => r.villageShort.trim().toLowerCase()));
    const totalVal = publishedRows.reduce((s, r) => s + (r.totalValueIdr || 0), 0);
    return {
      totalCount: effectiveRows.length,
      publishedCount: publishedRows.length,
      villagesCount: villages.size,
      totalVal,
    };
  }, [effectiveRows]);

  const resetForm = () => {
    setEditingId(null);
    setCustomerName('');
    setOccupation('Warga');
    setVehicleType('');
    setPlateNumber('');
    setPartsCostIdr(0);
    setStoryId('');
    setNotes('');
    setPublished(true);
  };

  const applyTsmGroupPreset = (num: 1 | 2 | 3) => {
    const grp = REAL_TSM_GROUPS.find((g) => g.groupNumber === num);
    if (!grp) return;
    setDepartmentCode('TSM');
    setGroupNumber(grp.groupNumber);
    setGroupLabel(grp.groupLabel);
    setStudentsText(grp.students.join(', '));
    setServiceFeeIdr(40000);
    setCheckpointCount(6);
  };

  const handleVillagePresetChange = (presetLabel: string) => {
    const found = MADIUN_VILLAGE_PRESETS.find((v) => v.label === presetLabel);
    if (!found) return;
    setVillageShort(found.villageShort);
    setAddress(found.address);
    setLatitude(found.lat);
    setLongitude(found.lng);
  };

  const handleGetGps = () => {
    if (!navigator.geolocation) {
      onNotify('Perangkat tidak mendukung GPS browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setLocating(false);
        onNotify('Koordinat GPS lapangan berhasil diisi.');
      },
      () => {
        setLocating(false);
        onNotify('Gagal mengambil koordinat GPS. Pastikan izin lokasi diaktifkan.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressPhotoFileToDataUrl(file, 880);
      setPhotoUrl(dataUrl);
      onNotify('Foto dokumentasi siap disimpan.');
    } catch {
      onNotify('Gagal memproses foto. Pilih berkas JPG, PNG, atau WebP.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleStartEdit = (rec: FieldServiceRecord) => {
    setEditingId(rec.id);
    setDepartmentCode(rec.departmentCode);
    setGroupNumber(rec.groupNumber);
    setGroupLabel(rec.groupLabel);
    setStudentsText(rec.students.join(', '));
    setDateIso(rec.dateIso);
    setCustomerName(rec.customerName);
    setOccupation(rec.occupation);
    setVehicleType(rec.vehicleType);
    setPlateNumber(rec.plateNumber);
    setServiceSummary(rec.serviceSummary);
    setVillageShort(rec.villageShort);
    setAddress(rec.address);
    setLatitude(rec.latitude);
    setLongitude(rec.longitude);
    setCheckpointCount(rec.checkpointCount);
    setServiceFeeIdr(rec.serviceFeeIdr);
    setPartsCostIdr(rec.partsCostIdr);
    setStoryId(rec.storyId);
    setPhotoUrl(rec.photoUrl || OFFICIAL_MOVE_ASSETS.hero);
    setNotes(rec.notes || '');
    setPublished(rec.published);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !villageShort.trim()) return;
    setSaving(true);
    const parsedStudents = studentsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      departmentCode,
      groupNumber,
      groupLabel: groupLabel.trim() || `Kelompok ${groupNumber}`,
      students: parsedStudents.length > 0 ? parsedStudents : [profile.displayName],
      dateIso,
      customerName: customerName.trim(),
      occupation: occupation.trim() || 'Warga',
      vehicleType: vehicleType.trim() || 'Unit Layanan',
      plateNumber: plateNumber.trim(),
      serviceSummary: serviceSummary.trim() || 'Layanan Vokasi Gratis MOVE',
      address: address.trim() || villageShort.trim(),
      villageShort: villageShort.trim(),
      latitude: Number(latitude) || -7.696375,
      longitude: Number(longitude) || 111.517137,
      checkpointCount: Number(checkpointCount) || 0,
      serviceFeeIdr: Number(serviceFeeIdr) || 0,
      partsCostIdr: Number(partsCostIdr) || 0,
      storyId: storyId.trim(),
      photoUrl: photoUrl.trim() || OFFICIAL_MOVE_ASSETS.hero,
      notes: notes.trim(),
      published,
    };

    try {
      if (editingId) {
        await updateFieldServiceRecord(profile, editingId, payload);
        onNotify(`Data layanan "${customerName}" diperbarui & langsung tersinkron ke Web Publik.`);
      } else {
        await createFieldServiceRecord(profile, payload);
        onNotify(`Layanan "${customerName}" (${villageShort}) ditambahkan ke Statistik, Peta Pin Ungu & Web Publik!`);
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      console.error('Save service record error:', err);
      onNotify('Gagal menyimpan data layanan lapangan. Periksa isian atau hak akses Anda.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (rec: FieldServiceRecord) => {
    try {
      await updateFieldServiceRecord(profile, rec.id, {
        departmentCode: rec.departmentCode,
        groupNumber: rec.groupNumber,
        groupLabel: rec.groupLabel,
        students: rec.students,
        dateIso: rec.dateIso,
        customerName: rec.customerName,
        occupation: rec.occupation,
        vehicleType: rec.vehicleType,
        plateNumber: rec.plateNumber,
        serviceSummary: rec.serviceSummary,
        address: rec.address,
        villageShort: rec.villageShort,
        latitude: rec.latitude,
        longitude: rec.longitude,
        checkpointCount: rec.checkpointCount,
        serviceFeeIdr: rec.serviceFeeIdr,
        partsCostIdr: rec.partsCostIdr,
        storyId: rec.storyId,
        photoUrl: rec.photoUrl,
        notes: rec.notes,
        published: !rec.published,
      });
      await onRefresh();
      onNotify(
        `Status tayang "${rec.customerName}" diubah menjadi ${!rec.published ? 'Tayang Publik' : 'Draft Tersembunyi'}.`
      );
    } catch {
      onNotify('Gagal memperbarui status tayang data layanan.');
    }
  };

  const handleDelete = async (rec: FieldServiceRecord) => {
    try {
      await deleteFieldServiceRecord(profile, rec.id);
      if (editingId === rec.id) resetForm();
      await onRefresh();
      onNotify(`Data layanan "${rec.customerName}" dihapus dari database & Web Publik.`);
    } catch {
      onNotify('Gagal menghapus data layanan. Pastikan Anda pembuat data atau Pimpinan/Admin.');
    }
  };

  const handleSeed21Tsm = async () => {
    setSeeding(true);
    try {
      const count = await seedRealTsmServiceRecords(profile, portalConfig);
      await onRefresh();
      onNotify(`${count} data riil pelanggan MOVE TSM berhasil diimpor ke Database Live dan kini bisa diedit penuh!`);
    } catch (err) {
      console.error(err);
      onNotify('Gagal mengimpor 21 data riil TSM. Pastikan Anda memiliki akses Pimpinan/Admin.');
    } finally {
      setSeeding(false);
    }
  };

  const liveTotalPreview = (Number(serviceFeeIdr) || 0) + (Number(partsCostIdr) || 0);

  return (
    <div className="space-y-6">
      {/* Top Status & 1-Click Seed Banner */}
      <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#5B21B6] mb-1">
            Input Tunggal Layanan Lapangan → Otomatis ke Web Publik
          </p>
          <h2 className="text-lg font-bold text-[#171326]">
            Data Pelanggan, Statistik Dampak, Peta Pin Ungu &amp; Galeri Cerita
          </h2>
          <p className="text-xs text-[#57506B] mt-0.5">
            Aktif saat ini: <strong className="text-[#171326] font-mono-num">{summaryStats.publishedCount} layanan tayang</strong> di{' '}
            <strong className="text-[#171326] font-mono-num">{summaryStats.villagesCount} titik desa</strong> · Total nilai gratis{' '}
            <strong className="text-[#5B21B6] font-mono-num">{formatRupiah(summaryStats.totalVal)}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!portalConfig.serviceRecordsSeeded && isLeadership && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed21Tsm}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FFF7E6] hover:bg-[#FEF3C7] border border-[#F59E0B] text-[#92400E] rounded-xl text-xs font-bold cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{seeding ? 'Mengimpor 21 Data...' : 'Impor 21 Data Riil TSM ke Database Live'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPublicPortal}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#DCD6EE] hover:border-[#5B21B6] rounded-xl text-xs font-semibold text-[#171326] cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#5B21B6]" />
            <span>Lihat di Web Publik</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: SINGLE-ENTRY CREATE / EDIT FORM */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#F1EEF9]">
            <div>
              <h3 className="text-base font-bold text-[#171326]">
                {editingId ? `Edit Layanan: ${customerName}` : 'Input Layanan & Titik Peta Baru'}
              </h3>
              <p className="text-xs text-[#57506B]">
                Sekali simpan langsung memperbarui statistik, pin ungu Google Maps, kartu desa, dan tabel rekap.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="p-1.5 text-[#57506B] hover:text-[#171326] cursor-pointer"
                title="Batal edit"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Quick TSM Group Presets */}
          <div>
            <span className="block text-[11px] font-semibold text-[#57506B] mb-1.5">
              Isi Cepat Tim Kelompok TSM (Opsional):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {([1, 2, 3] as const).map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => applyTsmGroupPreset(num)}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF9FE] hover:bg-[#F3EFFD] border border-[#DCD6EE] text-[11px] font-semibold text-[#5B21B6] cursor-pointer"
                >
                  Kelompok {num} TSM
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Jurusan</label>
              <select
                value={departmentCode}
                onChange={(e) => {
                  const next = e.target.value;
                  setDepartmentCode(next);
                  if (next === 'TSM') {
                    setServiceFeeIdr(40000);
                    setServiceSummary('Service & cuci sepeda motor gratis');
                  }
                }}
                className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
              >
                {SMKN1_GEGER_DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">
                Tanggal Layanan
              </label>
              <input
                type="date"
                required
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">No. Kel.</label>
              <input
                type="number"
                min={1}
                max={50}
                value={groupNumber}
                onChange={(e) => {
                  const n = Math.max(1, Number(e.target.value) || 1);
                  setGroupNumber(n);
                  setGroupLabel(`Kelompok ${n}`);
                }}
                className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-[#171326] mb-1">Label Kelompok</label>
              <input
                type="text"
                value={groupLabel}
                onChange={(e) => setGroupLabel(e.target.value)}
                placeholder="Kelompok 1"
                className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#171326] mb-1">
              Nama Murid Pelaksana (pisahkan dengan koma, 2–5 murid)
            </label>
            <input
              type="text"
              required
              value={studentsText}
              onChange={(e) => setStudentsText(e.target.value)}
              placeholder="Contoh: Alwi Afdilah, Miqola Rendra P., Zakia Saputra"
              className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">
                Nama Pelanggan / Mitra
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Contoh: Pak Budi / UMKM Sari"
                className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">
                Pekerjaan / Kategori
              </label>
              <input
                type="text"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                placeholder="Wiraswasta / Petani / UMKM"
                className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">
                {departmentCode === 'TSM' ? 'Jenis Sepeda Motor' : 'Objek / Perangkat Layanan'}
              </label>
              <input
                type="text"
                required
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                placeholder={departmentCode === 'TSM' ? 'Honda Beat / Vario 125' : 'Router Wi-Fi / Pembukuan'}
                className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">
                {departmentCode === 'TSM' ? 'Nomor Polisi (Opsional)' : 'Kode Unit (Opsional)'}
              </label>
              <input
                type="text"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value)}
                placeholder="AE 1234 XX"
                className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#171326] mb-1">
              Ringkasan Layanan
            </label>
            <input
              type="text"
              required
              value={serviceSummary}
              onChange={(e) => setServiceSummary(e.target.value)}
              className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
            />
          </div>

          {/* Location & GPS Box */}
          <div className="p-3.5 rounded-xl bg-[#FAF9FE] border border-[#E8E4F3] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#171326] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#7C3AED]" />
                <span>Lokasi Desa &amp; Titik Pin Ungu Google Maps</span>
              </span>
              <button
                type="button"
                disabled={locating}
                onClick={handleGetGps}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#DCD6EE] hover:border-[#5B21B6] text-[11px] font-bold text-[#5B21B6] inline-flex items-center gap-1 cursor-pointer"
              >
                <LocateFixed className="w-3 h-3" />
                <span>{locating ? 'Mencari...' : 'GPS Saya'}</span>
              </button>
            </div>

            <select
              aria-label="Preset cepat desa Kabupaten Madiun"
              value=""
              onChange={(e) => handleVillagePresetChange(e.target.value)}
              className="w-full min-h-[38px] rounded-lg border border-[#DCD6EE] px-3 text-xs bg-white font-medium"
            >
              <option value="">-- Pilih Preset Desa Kab. Madiun (Auto Koordinat) --</option>
              {MADIUN_VILLAGE_PRESETS.map((v) => (
                <option key={v.label} value={v.label}>
                  {v.label}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                  Nama Desa &amp; Kecamatan
                </label>
                <input
                  type="text"
                  required
                  value={villageShort}
                  onChange={(e) => setVillageShort(e.target.value)}
                  placeholder="Desa Uteran, Kec. Geger"
                  className="w-full min-h-[38px] rounded-lg border border-[#DCD6EE] bg-white px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                  Alamat Lengkap
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Desa Uteran Kec. Geger Kab. Madiun"
                  className="w-full min-h-[38px] rounded-lg border border-[#DCD6EE] bg-white px-2.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                  Latitude
                </label>
                <input
                  type="number"
                  step="0.000001"
                  required
                  value={latitude}
                  onChange={(e) => setLatitude(Number(e.target.value))}
                  className="w-full min-h-[38px] rounded-lg border border-[#DCD6EE] bg-white px-2.5 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#171326] mb-1">
                  Longitude
                </label>
                <input
                  type="number"
                  step="0.000001"
                  required
                  value={longitude}
                  onChange={(e) => setLongitude(Number(e.target.value))}
                  className="w-full min-h-[38px] rounded-lg border border-[#DCD6EE] bg-white px-2.5 text-xs font-mono-num"
                />
              </div>
            </div>
          </div>

          {/* Financials & Checkpoints */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Titik Cek</label>
              <input
                type="number"
                min={0}
                max={20}
                value={checkpointCount}
                onChange={(e) => setCheckpointCount(Number(e.target.value))}
                className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Jasa (Rp)</label>
              <input
                type="number"
                min={0}
                step={1000}
                value={serviceFeeIdr}
                onChange={(e) => setServiceFeeIdr(Number(e.target.value))}
                className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Part (Rp)</label>
              <input
                type="number"
                min={0}
                step={500}
                value={partsCostIdr}
                onChange={(e) => setPartsCostIdr(Number(e.target.value))}
                className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-[#F3EFFD] border border-[#DDD6FE] flex items-center justify-between text-xs">
            <span className="font-semibold text-[#4C1D95]">Total Nilai Gratis ke Warga</span>
            <span className="font-mono-num font-extrabold text-[#5B21B6] text-sm">
              {formatRupiah(liveTotalPreview)}
            </span>
          </div>

          {/* Documentation Photo */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#171326]">
              Foto Dokumentasi Kegiatan
            </label>
            <div className="flex items-center gap-3">
              <div className="w-20 h-14 rounded-lg overflow-hidden border border-[#E8E4F3] bg-[#FAF9FE] shrink-0">
                <MoveImage src={photoUrl} alt="Foto layanan" className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 flex flex-wrap gap-2">
                <label className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F3EFFD] hover:bg-[#E9E2FA] text-[#5B21B6] text-xs font-bold cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{uploadingPhoto ? 'Mengompresi...' : 'Upload Foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                  />
                </label>
                <select
                  aria-label="Pilih foto preset"
                  value={PHOTO_PRESETS.some((p) => p.value === photoUrl) ? photoUrl : ''}
                  onChange={(e) => {
                    if (e.target.value) setPhotoUrl(e.target.value);
                  }}
                  className="min-h-[34px] rounded-lg border border-[#DCD6EE] px-2 text-xs bg-white"
                >
                  <option value="">-- Preset --</option>
                  {PHOTO_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs font-semibold text-[#171326] cursor-pointer">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="h-4 w-4 accent-[#5B21B6] cursor-pointer"
            />
            <span>Langsung tayangkan di Web Publik (Statistik, Peta Pin Ungu &amp; Rekap)</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-[#5B21B6] hover:bg-[#4C1D95] disabled:opacity-60 text-white text-sm font-bold rounded-xl cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {saving
                ? 'Menyimpan...'
                : editingId
                ? 'Simpan Perubahan Layanan'
                : 'Simpan & Tampilkan ke Web Publik'}
            </span>
          </button>
        </form>

        {/* RIGHT COLUMN: LIVE TABLE & CONTROLS */}
        <div className="lg:col-span-7 bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#171326]">
                Daftar Data Layanan Lapangan ({filteredRows.length})
              </h3>
              <p className="text-xs text-[#57506B]">
                {portalConfig.serviceRecordsSeeded
                  ? 'Semua baris tersimpan live di Firestore — klik Edit, Sembunyikan, atau Hapus kapan saja.'
                  : 'Data baru langsung live. Klik "Impor 21 Data Riil TSM" di atas agar 21 data awal juga bisa diedit/hapus.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                exportRowsToCsv(
                  'Data-Layanan-MOVE-SMKN1Geger.csv',
                  [
                    'Tanggal',
                    'Jurusan',
                    'Kelompok',
                    'Siswa',
                    'Pelanggan',
                    'Objek/Motor',
                    'Desa',
                    'Titik Cek',
                    'Jasa (Rp)',
                    'Part (Rp)',
                    'Total (Rp)',
                    'Status',
                  ],
                  filteredRows.map((r) => [
                    r.dateLabel,
                    r.departmentCode,
                    r.groupLabel,
                    r.students.join('; '),
                    r.customerName,
                    `${r.vehicleType} ${r.plateNumber}`.trim(),
                    r.villageShort,
                    String(r.checkpointCount),
                    String(r.serviceFeeIdr),
                    String(r.partsCostIdr),
                    String(r.totalValueIdr),
                    r.published ? 'Tayang' : 'Draft',
                  ])
                )
              }
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#DCD6EE] hover:border-[#5B21B6] rounded-lg text-xs font-semibold shrink-0 self-start sm:self-auto cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#5B21B6]" />
              <span>Export CSV</span>
            </button>
          </div>

          {/* Search & Department Filter */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6B6380] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari pelanggan, desa, motor, atau nama siswa..."
                className="w-full min-h-[38px] pl-9 pr-3 rounded-lg border border-[#DCD6EE] text-xs"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="min-h-[38px] rounded-lg border border-[#DCD6EE] px-3 text-xs bg-white font-semibold"
            >
              <option value="ALL">Semua Jurusan</option>
              {SMKN1_GEGER_DEPARTMENTS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EFEBF8] text-[#57506B]">
                  <th className="py-2.5 pr-3 font-semibold">Pelanggan &amp; Objek</th>
                  <th className="py-2.5 pr-3 font-semibold">Desa &amp; Tim</th>
                  <th className="py-2.5 pr-3 font-semibold text-right">Nilai Gratis</th>
                  <th className="py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F1FA]">
                {filteredRows.map((rec) => {
                  const canEditRow = !rec.isBaselineOnly;
                  const canDeleteRow =
                    canEditRow && (isLeadership || rec.createdBy === profile.uid);
                  return (
                    <tr key={rec.id} className={editingId === rec.id ? 'bg-[#F8F5FF]' : ''}>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#171326]">{rec.customerName}</span>
                          <span className="text-[10px] font-bold text-[#5B21B6]">
                            {rec.departmentCode}
                          </span>
                          {!rec.published && (
                            <span className="text-[10px] font-semibold text-amber-700">
                              (Draft)
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#57506B]">
                          {rec.vehicleType}
                          {rec.plateNumber ? ` · ${rec.plateNumber}` : ''}
                        </p>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-[#171326]">{rec.villageShort}</p>
                        <p className="text-[11px] text-[#6B6380]">
                          {rec.groupLabel} · {rec.dateLabel}
                        </p>
                      </td>
                      <td className="py-3 pr-3 text-right whitespace-nowrap">
                        <p className="font-mono-num font-bold text-[#5B21B6]">
                          {formatRupiah(rec.totalValueIdr)}
                        </p>
                        <p className="text-[10px] font-mono-num text-[#6B6380]">
                          {rec.checkpointCount} titik cek
                        </p>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        {canEditRow ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(rec)}
                              title="Edit data"
                              className="p-1.5 text-[#57506B] hover:text-[#5B21B6] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePublished(rec)}
                              title={rec.published ? 'Sembunyikan dari publik' : 'Tayangkan ke publik'}
                              className="p-1.5 text-[#57506B] hover:text-[#171326] cursor-pointer"
                            >
                              {rec.published ? (
                                <Eye className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                              )}
                            </button>
                            {canDeleteRow && (
                              <button
                                type="button"
                                onClick={() => handleDelete(rec)}
                                title="Hapus data"
                                className="p-1.5 text-[#57506B] hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[10px] font-medium text-[#6B6380]">
                            Bawaan TSM
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  Database,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  Handshake,
  ImagePlus,
  Layers,
  MapPin,
  Sliders,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import {
  GENERATED_ASSETS,
  ROLE_LABELS,
  SMKN1_GEGER_DEPARTMENTS,
  UserRole,
  getDepartmentPreset,
  type CmsContent,
  type CommunityRequest,
  type FieldServiceRecord,
  type MasterItem,
  type MoveProgram,
  type PortalConfig,
  type UserProfile,
} from '../types/move';
import {
  adminUpdateUserRole,
  createCmsContent,
  createCommunityRequest,
  createMasterItem,
  createProgram,
  deleteCmsContent,
  deleteMasterItem,
  submitPartnerFeedback,
  toggleCmsPublished,
  updateCmsContent,
  updateCommunityRequestStatus,
  updateOwnProfile,
} from '../lib/moveService';
import { compressPhotoFileToDataUrl } from '../data/portalDefaults';
import { exportRowsToCsv } from '../lib/pdfExport';
import { getRolePermissions, type OperationsSubTabId } from '../lib/rbac';
import { PortalControlPanel } from './PortalControlPanel';
import {
  FieldServiceRecordsPanel,
  type FieldServicePrefill,
} from './FieldServiceRecordsPanel';
import { LocationMapPicker } from './LocationMapPicker';
import { MoveImage } from './MoveImage';

interface OperationsAndCmsViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  initialSubTab?: OperationsSubTabId;
  portalConfig: PortalConfig;
  serviceRecords: FieldServiceRecord[];
  masterItems: MasterItem[];
  programs: MoveProgram[];
  cmsContents: CmsContent[];
  requests: CommunityRequest[];
  users: UserProfile[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenPublicPortal: () => void;
}

const REQUEST_STATUS_LABEL: Record<CommunityRequest['status'], string> = {
  pending: 'Menunggu Telaah',
  reviewed: 'Ditelaah Sekolah',
  matched: 'Dipasangkan ke Proyek',
  completed: 'Selesai Dilayani',
  declined: 'Belum Dapat Dipenuhi',
};

export function OperationsAndCmsView({
  profile,
  effectiveRole,
  initialSubTab,
  portalConfig,
  serviceRecords,
  masterItems,
  programs,
  cmsContents,
  requests,
  users,
  onRefresh,
  onNotify,
  onOpenPublicPortal,
}: OperationsAndCmsViewProps) {
  const perms = getRolePermissions(effectiveRole);
  const isAdmin = perms.canManageMasterData;
  const isLeadership = perms.canManageCms || perms.canManagePrograms;
  const isStaff = perms.canReviewPartnerRequests;

  const [subTab, setSubTab] = useState<OperationsSubTabId>(
    initialSubTab && perms.allowedOperationsTabs.includes(initialSubTab)
      ? initialSubTab
      : perms.allowedOperationsTabs[0]
  );

  useEffect(() => {
    if (!perms.allowedOperationsTabs.includes(subTab)) {
      setSubTab(perms.allowedOperationsTabs[0]);
    }
  }, [effectiveRole, subTab, perms.allowedOperationsTabs]);
  const [saving, setSaving] = useState(false);
  const [fieldPrefill, setFieldPrefill] = useState<FieldServicePrefill | null>(null);

  // Community Partner request state
  const [reqPartner, setReqPartner] = useState('');
  const [reqOrgType, setReqOrgType] = useState('Pemerintah Desa');
  const [reqDept, setReqDept] = useState('TSM');
  const [reqCategory, setReqCategory] = useState<string>(getDepartmentPreset('TSM').serviceCategories[0]);
  const [reqLocation, setReqLocation] = useState('');
  const [reqLat, setReqLat] = useState<number | null>(null);
  const [reqLng, setReqLng] = useState<number | null>(null);
  const [reqDesc, setReqDesc] = useState('');
  const [reqUrgency, setReqUrgency] = useState<'normal' | 'prioritas'>('normal');
  const [expandedMapReqId, setExpandedMapReqId] = useState<string | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, { rating: number; text: string }>>({});

  // Program form state
  const [pCode, setPCode] = useState('');
  const [pName, setPName] = useState('');
  const [pDept, setPDept] = useState('ALL');
  const [pPeriod, setPPeriod] = useState('Semester Ganjil 2026/2027');
  const [pPic, setPPic] = useState('');
  const [pTarget, setPTarget] = useState('');
  const [pObjective, setPObjective] = useState('');
  const [pIndicator, setPIndicator] = useState('');

  // CMS form state (Create + Edit + Photo Upload)
  const [editingCmsId, setEditingCmsId] = useState<string | null>(null);
  const [cType, setCType] = useState<CmsContent['contentType']>('news');
  const [cTitle, setCTitle] = useState('');
  const [cCategory, setCCategory] = useState('Berita Sekolah');
  const [cExcerpt, setCExcerpt] = useState('');
  const [cBody, setCBody] = useState('');
  const [cImage, setCImage] = useState<string>(GENERATED_ASSETS.hero);
  const [cPublished, setCPublished] = useState(true);
  const [uploadingCmsPhoto, setUploadingCmsPhoto] = useState(false);

  // Master Data form state
  const [mType, setMType] = useState<MasterItem['entityType']>('department');
  const [mCode, setMCode] = useState('');
  const [mName, setMName] = useState('');
  const [mMeta, setMMeta] = useState('');

  // Own profile quick update
  const [ownName, setOwnName] = useState(profile.displayName);
  const [ownDept, setOwnDept] = useState(profile.departmentCode);
  const [ownClass, setOwnClass] = useState(profile.className);
  const [ownNisNip, setOwnNisNip] = useState(profile.nisNip);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqPartner.trim() || !reqDesc.trim()) return;
    setSaving(true);
    try {
      await createCommunityRequest(profile, {
        partnerName: reqPartner,
        organizationType: reqOrgType,
        departmentCode: reqDept,
        serviceCategory: reqCategory,
        location: reqLocation || 'Kecamatan Geger, Madiun',
        latitude: reqLat,
        longitude: reqLng,
        description: reqDesc,
        urgency: reqUrgency,
      });
      setReqPartner('');
      setReqLocation('');
      setReqLat(null);
      setReqLng(null);
      setReqDesc('');
      await onRefresh();
      onNotify(
        reqLat !== null && reqLng !== null
          ? 'Pengajuan kebutuhan pelayanan masyarakat & titik peta berhasil dikirim.'
          : 'Pengajuan kebutuhan pelayanan masyarakat berhasil dikirim.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pCode.trim() || !pName.trim()) return;
    setSaving(true);
    try {
      await createProgram(profile, {
        code: pCode,
        name: pName,
        objective: pObjective,
        targetAudience: pTarget,
        description: pObjective,
        picName: pPic || profile.displayName,
        departmentCode: pDept,
        period: pPeriod,
        successIndicator: pIndicator,
        status: 'active',
      });
      setPCode('');
      setPName('');
      setPObjective('');
      setPTarget('');
      setPIndicator('');
      await onRefresh();
      onNotify('Program induk MOVE berhasil diterbitkan.');
    } finally {
      setSaving(false);
    }
  };

  const resetCmsForm = () => {
    setEditingCmsId(null);
    setCType('news');
    setCTitle('');
    setCCategory('Berita Sekolah');
    setCExcerpt('');
    setCBody('');
    setCImage(GENERATED_ASSETS.hero);
    setCPublished(true);
  };

  const handleUploadCmsImage = async (file: File | undefined) => {
    if (!file) return;
    setUploadingCmsPhoto(true);
    try {
      const dataUrl = await compressPhotoFileToDataUrl(file, 880);
      setCImage(dataUrl);
      onNotify('Foto CMS berhasil diunggah.');
    } catch {
      onNotify('Gagal memproses foto CMS.');
    } finally {
      setUploadingCmsPhoto(false);
    }
  };

  const handleSubmitCms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cTitle.trim() || !cExcerpt.trim()) return;
    setSaving(true);
    try {
      const payload = {
        contentType: cType,
        title: cTitle,
        excerpt: cExcerpt,
        body: cBody || cExcerpt,
        category: cCategory,
        imageUrl: cImage,
        authorName: profile.displayName,
        eventDate: new Date().toISOString().slice(0, 10),
        published: cPublished,
        featured: true,
      };
      if (editingCmsId) {
        await updateCmsContent(profile, editingCmsId, payload);
        onNotify(`Konten CMS "${cTitle}" berhasil diperbarui di Website Publik MOVE.`);
      } else {
        await createCmsContent(profile, payload);
        onNotify('Konten CMS berhasil dipublikasikan ke Website Publik MOVE.');
      }
      resetCmsForm();
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mCode.trim() || !mName.trim()) return;
    setSaving(true);
    try {
      await createMasterItem(profile, {
        entityType: mType,
        code: mCode,
        name: mName,
        meta: mMeta,
        active: true,
      });
      setMCode('');
      setMName('');
      setMMeta('');
      await onRefresh();
      onNotify('Data master berhasil ditambahkan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOwnProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOwnProfile(profile.uid, {
        displayName: ownName,
        departmentCode: ownDept,
        className: ownClass,
        nisNip: ownNisNip,
      });
      await onRefresh();
      onNotify('Profil pengguna berhasil diperbarui.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#5B21B6] mb-1">
              Kontrol Penuh Web Publik, Input Layanan Lapangan, Mitra &amp; Administrasi
            </p>
            <h1 className="text-2xl font-bold text-[#171326] tracking-tight">
              Pusat Kontrol Web &amp; Operasional MOVE
            </h1>
          </div>

          <button
            type="button"
            onClick={onOpenPublicPortal}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#5B21B6] hover:bg-[#4C1D95] text-white rounded-xl text-xs font-bold shadow-xs shrink-0 self-start sm:self-auto transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Buka Halaman Web Publik</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 p-1.5 bg-[#E9E1FA]/90 border border-[#D8CBF5] rounded-xl overflow-x-auto max-w-full">
          {(
            [
              { id: 'web_control', label: 'Kontrol Web Publik', icon: Sliders },
              { id: 'field_records', label: 'Layanan & Peta', icon: MapPin },
              { id: 'partner', label: effectiveRole === UserRole.MITRA ? 'Pengajuan Layanan' : 'Mitra', icon: Handshake },
              { id: 'programs', label: 'Program', icon: Layers },
              { id: 'cms', label: 'CMS Berita', icon: Globe },
              { id: 'master', label: 'Master Data', icon: Database },
              { id: 'users', label: perms.canViewAllUsers ? 'Pengguna & RBAC' : 'Profil Saya', icon: UserCog },
            ] as const
          )
            .filter((t) => perms.allowedOperationsTabs.includes(t.id))
            .map((t) => {
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#5B21B6] text-white shadow-xs'
                      : 'text-[#3C2868] hover:bg-white/80 hover:text-[#1A1033]'
                  }`}
                >
                  <t.icon className={`w-3.5 h-3.5 ${active ? 'text-[#FBBF24]' : 'text-[#5B21B6]'}`} />
                  <span>{t.label}</span>
                </button>
              );
            })}
        </div>
      </div>

      {/* SUBTAB 0A: LIVE PUBLIC WEB PORTAL CONTROL */}
      {subTab === 'web_control' && perms.allowedOperationsTabs.includes('web_control') && (
        <PortalControlPanel
          profile={profile}
          portalConfig={portalConfig}
          onRefresh={onRefresh}
          onNotify={onNotify}
          onOpenPublicPortal={onOpenPublicPortal}
        />
      )}

      {/* SUBTAB 0B: LIVE FIELD SERVICE RECORDS & MAP PINS */}
      {subTab === 'field_records' && perms.allowedOperationsTabs.includes('field_records') && (
        <FieldServiceRecordsPanel
          profile={profile}
          effectiveRole={effectiveRole}
          portalConfig={portalConfig}
          serviceRecords={serviceRecords}
          prefillDraft={fieldPrefill}
          onClearPrefill={() => setFieldPrefill(null)}
          onRefresh={onRefresh}
          onNotify={onNotify}
          onOpenPublicPortal={onOpenPublicPortal}
        />
      )}

      {/* SUBTAB 1: COMMUNITY PARTNER */}
      {subTab === 'partner' && perms.allowedOperationsTabs.includes('partner') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {perms.canSubmitPartnerRequest && (
          <form
            onSubmit={handleSubmitRequest}
            className="lg:col-span-5 bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4 self-start"
          >
            <div>
              <h2 className="text-base font-bold text-[#171326]">
                Pengajuan Kebutuhan Pelayanan Masyarakat
              </h2>
              <p className="text-xs text-[#57506B]">
                Mitra desa, UMKM, sekolah, atau warga dapat mengajukan layanan vokasi sesuai jurusan SMKN 1 Geger.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Nama Mitra / Instansi / Warga</label>
              <input
                type="text"
                required
                value={reqPartner}
                onChange={(e) => setReqPartner(e.target.value)}
                placeholder="Contoh: Pemerintah Desa Pagotan / UMKM Batik Geger"
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Jenis Organisasi</label>
                <select
                  value={reqOrgType}
                  onChange={(e) => setReqOrgType(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
                >
                  <option>Pemerintah Desa</option>
                  <option>UMKM Lokal</option>
                  <option>Rumah Ibadah / Fasilitas Umum</option>
                  <option>Sekolah / Lembaga Pendidikan</option>
                  <option>Komunitas Warga</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Jurusan Tujuan</label>
                <select
                  value={reqDept}
                  onChange={(e) => {
                    const next = e.target.value;
                    setReqDept(next);
                    setReqCategory(getDepartmentPreset(next).serviceCategories[0]);
                  }}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
                >
                  {SMKN1_GEGER_DEPARTMENTS.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Jenis Layanan</label>
                <select
                  value={reqCategory}
                  onChange={(e) => setReqCategory(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
                >
                  {getDepartmentPreset(reqDept).serviceCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Prioritas</label>
                <select
                  value={reqUrgency}
                  onChange={(e) => setReqUrgency(e.target.value as 'normal' | 'prioritas')}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
                >
                  <option value="normal">Normal</option>
                  <option value="prioritas">Prioritas</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Lokasi</label>
              <input
                type="text"
                required
                value={reqLocation}
                onChange={(e) => setReqLocation(e.target.value)}
                placeholder="Desa, Kecamatan, Kabupaten Madiun"
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
            <LocationMapPicker
              latitude={reqLat}
              longitude={reqLng}
              onChange={(lat, lng) => {
                setReqLat(lat);
                setReqLng(lng);
              }}
              onSelectVillage={(villageShort) => {
                if (!reqLocation.trim()) {
                  setReqLocation(villageShort);
                }
              }}
              hubLat={portalConfig.hubLat}
              hubLng={portalConfig.hubLng}
              hubLabel={portalConfig.hubShortLabel}
              compact
            />
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Deskripsi Kebutuhan</label>
              <textarea
                rows={3}
                required
                value={reqDesc}
                onChange={(e) => setReqDesc(e.target.value)}
                className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              {saving ? 'Mengirim...' : 'Kirim Pengajuan Layanan'}
            </button>
          </form>
          )}

          <div className={`${perms.canSubmitPartnerRequest ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
            {requests.length === 0 ? (
              <div className="bg-white border border-[#E8E4F3] rounded-2xl p-10 text-center text-sm text-[#57506B]">
                Belum ada pengajuan mitra masyarakat.
              </div>
            ) : (
              requests.map((r) => {
                const draft = feedbackDraft[r.id] || { rating: r.rating || 5, text: r.testimonial || '' };
                return (
                  <article
                    key={r.id}
                    className="bg-white border border-[#E8E4F3] rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57506B]">
                      <div>
                        <strong className="text-[#5B21B6]">{r.departmentCode}</strong>
                        <span aria-hidden="true"> · </span>
                        <span>{r.organizationType}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{r.location}</span>
                      </div>
                      <span className="font-semibold text-[#171326]">
                        {REQUEST_STATUS_LABEL[r.status]}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#171326]">{r.partnerName}</h3>
                    <p className="text-sm text-[#57506B]">{r.description}</p>

                    {typeof r.latitude === 'number' && typeof r.longitude === 'number' && (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF8FF] border border-[#DDD6FE] px-3.5 py-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <MapPin className="w-3.5 h-3.5 text-[#6D28D9] shrink-0" />
                            <span className="font-bold text-[#4C1D95]">Titik Peta Tercatat:</span>
                            <span className="font-mono-num text-[#1A1033]">
                              {r.latitude.toFixed(6)}, {r.longitude.toFixed(6)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedMapReqId((prev) => (prev === r.id ? null : r.id))
                              }
                              className="px-2.5 py-1 rounded-lg bg-white border border-[#C4B5FD] hover:border-[#5B21B6] text-[#5B21B6] font-bold text-[11px] cursor-pointer"
                            >
                              {expandedMapReqId === r.id ? 'Tutup Peta' : 'Lihat Peta'}
                            </button>
                            <a
                              href={`https://www.google.com/maps?q=${r.latitude},${r.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-bold text-[#6D28D9] hover:text-[#4C1D95] text-[11px]"
                            >
                              <span>G Maps</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>

                        {expandedMapReqId === r.id && (
                          <LocationMapPicker
                            latitude={r.latitude}
                            longitude={r.longitude}
                            onChange={() => {}}
                            hubLat={portalConfig.hubLat}
                            hubLng={portalConfig.hubLng}
                            hubLabel={portalConfig.hubShortLabel}
                            pinLabel={`${r.partnerName} — ${r.location}`}
                            readOnly
                          />
                        )}
                      </div>
                    )}

                    {r.testimonial && (
                      <p className="text-xs text-[#171326] bg-[#FAF9FE] border border-[#EAE5F6] rounded-xl p-3">
                        Testimoni Mitra ({r.rating}/5): &ldquo;{r.testimonial}&rdquo;
                      </p>
                    )}

                    <div className="pt-3 border-t border-[#F1EEF9] flex flex-wrap items-center justify-between gap-3">
                      {isStaff && (
                        <div className="flex flex-wrap items-center gap-2">
                          {(['reviewed', 'matched', 'completed'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={async () => {
                                await updateCommunityRequestStatus(profile, r.id, st);
                                await onRefresh();
                                onNotify(`Status pengajuan ${r.partnerName} diubah menjadi ${REQUEST_STATUS_LABEL[st]}.`);
                              }}
                              className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg border cursor-pointer ${
                                r.status === st
                                  ? 'bg-[#5B21B6] text-white border-[#5B21B6]'
                                  : 'bg-white border-[#DCD6EE] text-[#171326] hover:border-[#5B21B6]'
                              }`}
                            >
                              {REQUEST_STATUS_LABEL[st]}
                            </button>
                          ))}
                          {perms.canManageFieldRecords && (
                            <button
                              type="button"
                              onClick={() => {
                                setFieldPrefill({
                                  departmentCode: r.departmentCode || 'TSM',
                                  customerName: r.partnerName,
                                  occupation: r.organizationType,
                                  serviceSummary: r.serviceCategory,
                                  address: r.location,
                                  latitude: typeof r.latitude === 'number' ? r.latitude : null,
                                  longitude: typeof r.longitude === 'number' ? r.longitude : null,
                                  notes: r.description,
                                });
                                setSubTab('field_records');
                                onNotify(`Data & koordinat "${r.partnerName}" disiapkan di formulir Layanan & Peta.`);
                              }}
                              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg bg-[#FFF7E6] border border-[#F59E0B] text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              <span>Catat ke Layanan &amp; Peta</span>
                            </button>
                          )}
                        </div>
                      )}

                      {r.requesterUid === profile.uid && r.status !== 'completed' && (
                        <div className="w-full mt-2 space-y-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={1}
                              max={5}
                              value={draft.rating}
                              onChange={(e) =>
                                setFeedbackDraft((prev) => ({
                                  ...prev,
                                  [r.id]: { ...draft, rating: Number(e.target.value) },
                                }))
                              }
                              className="w-16 min-h-[38px] rounded-lg border border-[#DCD6EE] px-2 text-xs font-mono-num"
                            />
                            <input
                              type="text"
                              value={draft.text}
                              onChange={(e) =>
                                setFeedbackDraft((prev) => ({
                                  ...prev,
                                  [r.id]: { ...draft, text: e.target.value },
                                }))
                              }
                              placeholder="Tulis testimoni hasil layanan..."
                              className="flex-1 min-h-[38px] rounded-lg border border-[#DCD6EE] px-3 text-xs"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                await submitPartnerFeedback(profile, r.id, draft.rating, draft.text);
                                await onRefresh();
                                onNotify('Penilaian dan testimoni mitra tersimpan.');
                              }}
                              className="min-h-[38px] px-3 bg-[#5B21B6] text-white text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              Kirim Testimoni
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: MOVE PROGRAMS */}
      {subTab === 'programs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {isLeadership && (
            <form
              onSubmit={handleSubmitProgram}
              className="lg:col-span-5 bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4 self-start"
            >
              <h2 className="text-base font-bold text-[#171326]">Buat Program Induk MOVE</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#171326] mb-1">Kode Program</label>
                  <input
                    type="text"
                    required
                    value={pCode}
                    onChange={(e) => setPCode(e.target.value)}
                    placeholder="MOVE-TSM-2026"
                    className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#171326] mb-1">Kompetensi</label>
                  <select
                    value={pDept}
                    onChange={(e) => setPDept(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
                  >
                    <option value="ALL">ALL — Lintas Jurusan</option>
                    {SMKN1_GEGER_DEPARTMENTS.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Nama Program</label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#171326] mb-1">Periode</label>
                  <input
                    type="text"
                    value={pPeriod}
                    onChange={(e) => setPPeriod(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#171326] mb-1">Penanggung Jawab</label>
                  <input
                    type="text"
                    value={pPic}
                    onChange={(e) => setPPic(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Sasaran Masyarakat</label>
                <input
                  type="text"
                  value={pTarget}
                  onChange={(e) => setPTarget(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Tujuan Program</label>
                <textarea
                  rows={2}
                  required
                  value={pObjective}
                  onChange={(e) => setPObjective(e.target.value)}
                  className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Indikator Keberhasilan</label>
                <input
                  type="text"
                  value={pIndicator}
                  onChange={(e) => setPIndicator(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[44px] bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl cursor-pointer"
              >
                Simpan Program MOVE
              </button>
            </form>
          )}

          <div className={`${isLeadership ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
            {programs.map((pr) => (
              <article key={pr.id} className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs text-[#57506B] mb-1.5">
                  <span className="font-mono-num font-semibold text-[#5B21B6]">
                    {pr.code} · {pr.departmentCode} · {pr.period}
                  </span>
                  <span className="font-semibold text-emerald-700">Aktif</span>
                </div>
                <h3 className="text-base font-bold text-[#171326] mb-1">{pr.name}</h3>
                <p className="text-sm text-[#57506B] mb-3">{pr.objective}</p>
                <p className="text-xs text-[#6B6380]">
                  Sasaran: {pr.targetAudience} · PJ: {pr.picName} · Indikator: {pr.successIndicator}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: DYNAMIC CMS */}
      {subTab === 'cms' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {isLeadership && (
            <form
              onSubmit={handleSubmitCms}
              className="lg:col-span-5 bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4 self-start"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#171326]">
                    {editingCmsId ? 'Edit Konten CMS Publik' : 'Terbitkan Konten CMS Publik'}
                  </h2>
                  <p className="text-xs text-[#57506B]">
                    Konten yang diterbitkan otomatis tampil di bagian Berita &amp; Prestasi Web Publik MOVE.
                  </p>
                </div>
                {editingCmsId && (
                  <button
                    type="button"
                    onClick={resetCmsForm}
                    className="p-1.5 text-[#57506B] hover:text-[#171326] cursor-pointer"
                    title="Batal edit"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#171326] mb-1">Jenis Konten</label>
                  <select
                    value={cType}
                    onChange={(e) => setCType(e.target.value as CmsContent['contentType'])}
                    className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
                  >
                    <option value="news">Berita</option>
                    <option value="achievement">Prestasi</option>
                    <option value="resource">Panduan &amp; Berkas MOVE</option>
                    <option value="gallery">Galeri</option>
                    <option value="showcase">Karya Siswa</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#171326] mb-1">Kategori</label>
                  <input
                    type="text"
                    value={cCategory}
                    onChange={(e) => setCCategory(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Judul</label>
                <input
                  type="text"
                  required
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Ringkasan</label>
                <textarea
                  rows={2}
                  required
                  value={cExcerpt}
                  onChange={(e) => setCExcerpt(e.target.value)}
                  className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Isi Lengkap</label>
                <textarea
                  rows={3}
                  value={cBody}
                  onChange={(e) => setCBody(e.target.value)}
                  className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#171326]">Foto Sampul</label>
                <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#E8E4F3] bg-[#FAF9FE]">
                  <MoveImage src={cImage} alt="Pratinjau CMS" className="w-full h-full object-cover" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F3EFFD] hover:bg-[#E9E2FA] text-[#5B21B6] text-xs font-bold cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{uploadingCmsPhoto ? 'Mengompresi...' : 'Upload Foto'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadCmsImage(e.target.files?.[0])}
                    />
                  </label>
                  <select
                    aria-label="Pilih foto preset CMS"
                    value={
                      ([
                        GENERATED_ASSETS.hero,
                        GENERATED_ASSETS.automotive,
                        GENERATED_ASSETS.digitalUmkm,
                      ] as string[]).includes(cImage)
                        ? cImage
                        : ''
                    }
                    onChange={(e) => {
                      if (e.target.value) setCImage(e.target.value);
                    }}
                    className="min-h-[36px] flex-1 rounded-lg border border-[#DCD6EE] px-2.5 text-xs bg-white"
                  >
                    <option value="">-- Pilih Foto Bawaan --</option>
                    <option value={GENERATED_ASSETS.hero}>Kegiatan MOVE SMKN 1 Geger</option>
                    <option value={GENERATED_ASSETS.automotive}>Layanan Bengkel Sepeda Motor (TSM)</option>
                    <option value={GENERATED_ASSETS.digitalUmkm}>Pendampingan TKJ, Akuntansi, PS &amp; MP</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#171326] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cPublished}
                  onChange={(e) => setCPublished(e.target.checked)}
                  className="h-4 w-4 accent-[#5B21B6] cursor-pointer"
                />
                <span>Langsung tayangkan di Web Publik</span>
              </label>
              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[44px] bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl cursor-pointer"
              >
                {saving
                  ? 'Menyimpan...'
                  : editingCmsId
                  ? 'Simpan Perubahan Konten'
                  : 'Publikasikan ke Website MOVE'}
              </button>
            </form>
          )}

          <div className={`${isLeadership ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-3`}>
            {cmsContents.length === 0 ? (
              <div className="bg-white border border-[#E8E4F3] rounded-2xl p-10 text-center text-sm text-[#57506B]">
                Belum ada berita atau publikasi CMS. Tambahkan konten di formulir sebelah kiri untuk langsung tampil di Web Publik.
              </div>
            ) : (
              cmsContents.map((c) => (
                <div
                  key={c.id}
                  className={`bg-white border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    editingCmsId === c.id ? 'border-[#5B21B6] bg-[#FAF9FE]' : 'border-[#E8E4F3]'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-16 h-12 rounded-lg overflow-hidden border border-[#E8E4F3] bg-[#FAF9FE] shrink-0">
                      <MoveImage src={c.imageUrl} alt={c.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-[#57506B] mb-1">
                        <strong className="text-[#5B21B6]">{c.category}</strong> · {c.eventDate} ·{' '}
                        {c.published ? 'Tayang Publik' : 'Draft Tersembunyi'}
                      </p>
                      <h3 className="text-sm font-bold text-[#171326]">{c.title}</h3>
                      <p className="text-xs text-[#57506B] mt-1 line-clamp-2">{c.excerpt}</p>
                    </div>
                  </div>
                  {isLeadership && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCmsId(c.id);
                          setCType(c.contentType);
                          setCTitle(c.title);
                          setCCategory(c.category);
                          setCExcerpt(c.excerpt);
                          setCBody(c.body);
                          setCImage(c.imageUrl || GENERATED_ASSETS.hero);
                          setCPublished(c.published);
                        }}
                        className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-[#DCD6EE] hover:border-[#5B21B6] rounded-lg cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#5B21B6]" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleCmsPublished(profile, c.id, !c.published);
                          await onRefresh();
                          onNotify(`Status publikasi "${c.title}" diperbarui.`);
                        }}
                        className="min-h-[36px] px-3 py-1.5 text-xs font-semibold border border-[#DCD6EE] hover:border-[#5B21B6] rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        {c.published ? 'Draft' : 'Terbitkan'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus ${c.title}`}
                        onClick={async () => {
                          await deleteCmsContent(profile, c.id);
                          if (editingCmsId === c.id) resetCmsForm();
                          await onRefresh();
                          onNotify(`Konten "${c.title}" dihapus.`);
                        }}
                        className="min-h-[36px] p-2 text-[#6B6380] hover:text-rose-700 border border-[#DCD6EE] hover:border-rose-300 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 4: MASTER DATA */}
      {subTab === 'master' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {isAdmin && (
            <form
              onSubmit={handleSubmitMaster}
              className="lg:col-span-4 bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4 self-start"
            >
              <h2 className="text-base font-bold text-[#171326]">Tambah Master Data</h2>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Entitas</label>
                <select
                  value={mType}
                  onChange={(e) => setMType(e.target.value as MasterItem['entityType'])}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
                >
                  <option value="department">Kompetensi Keahlian</option>
                  <option value="class">Kelas</option>
                  <option value="academic_year">Tahun Pelajaran</option>
                  <option value="semester">Semester</option>
                  <option value="category">Kategori Proyek</option>
                  <option value="partner">Mitra</option>
                  <option value="location">Lokasi Kegiatan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Kode</label>
                <input
                  type="text"
                  required
                  value={mCode}
                  onChange={(e) => setMCode(e.target.value)}
                  placeholder="Contoh: BDP"
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Nama</label>
                <input
                  type="text"
                  required
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Keterangan</label>
                <input
                  type="text"
                  value={mMeta}
                  onChange={(e) => setMMeta(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[44px] bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl cursor-pointer"
              >
                Simpan Master Data
              </button>
            </form>
          )}

          <div className={`${isAdmin ? 'lg:col-span-8' : 'lg:col-span-12'} bg-white border border-[#E8E4F3] rounded-2xl p-6`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#171326]">
                Daftar Master Data Sekolah ({masterItems.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  exportRowsToCsv(
                    'Master-Data-MOVE-SMKN1Geger.csv',
                    ['Tipe', 'Kode', 'Nama', 'Keterangan'],
                    masterItems.map((m) => [m.entityType, m.code, m.name, m.meta])
                  )
                }
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#DCD6EE] rounded-lg text-xs font-semibold hover:border-[#5B21B6] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#5B21B6]" />
                <span>Export CSV</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#EFEBF8] text-[#57506B]">
                    <th className="py-2.5 pr-4 font-semibold">Entitas</th>
                    <th className="py-2.5 pr-4 font-semibold">Kode</th>
                    <th className="py-2.5 pr-4 font-semibold">Nama</th>
                    <th className="py-2.5 pr-4 font-semibold">Keterangan</th>
                    {isAdmin && <th className="py-2.5 text-right font-semibold">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F1FA]">
                  {masterItems.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 pr-4 text-[#57506B] whitespace-nowrap">{m.entityType}</td>
                      <td className="py-2.5 pr-4 font-mono-num font-semibold text-[#5B21B6] whitespace-nowrap">
                        {m.code}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-[#171326]">{m.name}</td>
                      <td className="py-2.5 pr-4 text-[#57506B]">{m.meta}</td>
                      {isAdmin && (
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            aria-label={`Hapus ${m.name}`}
                            onClick={async () => {
                              await deleteMasterItem(profile, m.id);
                              await onRefresh();
                              onNotify(`Item ${m.name} dihapus.`);
                            }}
                            className="p-1.5 text-[#6B6380] hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 5: USERS & RBAC */}
      {subTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveOwnProfile}
            className="lg:col-span-4 bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4 self-start"
          >
            <h2 className="text-base font-bold text-[#171326]">Profil Operasional Saya</h2>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Nama Tampilan</label>
              <input
                type="text"
                required
                value={ownName}
                onChange={(e) => setOwnName(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Jurusan</label>
                <select
                  value={ownDept}
                  onChange={(e) => setOwnDept(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
                >
                  <option value="ALL">ALL — Manajemen Sekolah</option>
                  {SMKN1_GEGER_DEPARTMENTS.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Kelas / Unit</label>
                <input
                  type="text"
                  value={ownClass}
                  onChange={(e) => setOwnClass(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">NIS / NIP</label>
              <input
                type="text"
                value={ownNisNip}
                onChange={(e) => setOwnNisNip(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              Simpan Perubahan Profil
            </button>
          </form>

          {perms.canViewAllUsers ? (
            <div className="lg:col-span-8 bg-white border border-[#E8E4F3] rounded-2xl p-6">
              <h2 className="text-base font-bold text-[#171326] mb-1">
                Manajemen Akun &amp; Hak Akses 7 Peran ({users.length})
              </h2>
              <p className="text-xs text-[#57506B] mb-4">
                {perms.canManageUserRoles
                  ? 'Admin dapat mengatur peran akun pengguna secara langsung. PII (email/telepon/alamat) terisolasi pada subkoleksi privat.'
                  : 'Mode pemantauan pimpinan — perubahan peran akun hanya dapat dilakukan oleh Super Admin / Admin Sekolah.'}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#EFEBF8] text-[#57506B]">
                      <th className="py-2.5 pr-4 font-semibold">Nama</th>
                      <th className="py-2.5 pr-4 font-semibold">NIS/NIP</th>
                      <th className="py-2.5 pr-4 font-semibold">Unit / Kelas</th>
                      <th className="py-2.5 font-semibold">Peran RBAC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F4F1FA]">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 pr-4 font-semibold text-[#171326]">{u.displayName}</td>
                        <td className="py-3 pr-4 font-mono-num text-[#57506B]">{u.nisNip || '-'}</td>
                        <td className="py-3 pr-4 text-[#57506B]">
                          {u.departmentCode} · {u.className}
                        </td>
                        <td className="py-3">
                          {perms.canManageUserRoles && (profile.role === UserRole.SUPER_ADMIN || profile.role === UserRole.ADMIN_SEKOLAH) ? (
                            <select
                              value={u.role}
                              onChange={async (e) => {
                                await adminUpdateUserRole(profile, u.uid, e.target.value as UserRole);
                                await onRefresh();
                                onNotify(`Peran ${u.displayName} diperbarui.`);
                              }}
                              className="min-h-[34px] rounded-lg border border-[#DCD6EE] px-2.5 text-xs bg-white"
                            >
                              {Object.values(UserRole).map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_LABELS[r]}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="font-semibold text-[#5B21B6]">{ROLE_LABELS[u.role]}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="lg:col-span-8 bg-white border border-[#E8E4F3] rounded-2xl p-6 self-start space-y-2">
              <h2 className="text-base font-bold text-[#171326]">
                Ringkasan Hak Akses: {ROLE_LABELS[effectiveRole]}
              </h2>
              <p className="text-sm text-[#57506B] leading-relaxed">{perms.summaryText}</p>
              <p className="text-xs text-[#6B6380] pt-2 border-t border-[#F1EEF9]">
                Daftar seluruh akun sekolah hanya dapat dilihat oleh Pimpinan dan Admin Sekolah demi menjaga privasi data siswa.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

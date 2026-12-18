import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Award,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FolderPlus,
  Handshake,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  DEPARTMENT_ESTIMATED_RATE_IDR,
  PROJECT_STATUS_META,
  ProjectStatus,
  ROLE_LABELS,
  UserRole,
  formatRupiah,
  type AuditLog,
  type CommunityRequest,
  type MoveProgram,
  type MoveProject,
  type UserProfile,
} from '../types/move';
import {
  REAL_TSM_CUSTOMER_RECORDS,
  REAL_TSM_GROUPS,
  REAL_TSM_SUMMARY,
} from '../data/officialMoveFront';
import { getRolePermissions } from '../lib/rbac';
import { exportExecutiveReportPdf, exportRowsToCsv } from '../lib/pdfExport';

interface ExecutiveDashboardProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  projects: MoveProject[];
  programs: MoveProgram[];
  users: UserProfile[];
  requests: CommunityRequest[];
  auditLogs: AuditLog[];
  seeding: boolean;
  onSeedInitialData: () => void;
  onOpenProject: (projectId: string) => void;
  onNavigate: (tab: string) => void;
}

export function ExecutiveDashboard({
  profile,
  effectiveRole,
  projects,
  programs,
  users,
  requests,
  auditLogs,
  seeding,
  onSeedInitialData,
  onOpenProject,
  onNavigate,
}: ExecutiveDashboardProps) {
  const perms = getRolePermissions(effectiveRole);

  const verifiedProjects = projects.filter(
    (p) => p.status === ProjectStatus.VERIFIED || p.status === ProjectStatus.PUBLISHED
  );
  const activeProjects = projects.filter((p) =>
    [
      ProjectStatus.SUBMITTED,
      ProjectStatus.APPROVED,
      ProjectStatus.IN_PROGRESS,
      ProjectStatus.MONITORING,
      ProjectStatus.REVISION,
    ].includes(p.status)
  );
  const pendingVerificationProjects = projects.filter(
    (p) =>
      p.status === ProjectStatus.SUBMITTED ||
      p.investigationStatus === 'submitted' ||
      p.actionStatus === 'submitted' ||
      p.reflectionStatus === 'submitted' ||
      p.demonstrationStatus === 'submitted'
  );

  // ==================== MITRA / MASYARAKAT DASHBOARD ====================
  if (effectiveRole === UserRole.MITRA) {
    const myRequests = requests.filter((r) => r.requesterUid === profile.uid);
    const displayedRequests = myRequests.length > 0 ? myRequests : requests;
    const completedReqs = displayedRequests.filter((r) => r.status === 'completed');
    const pendingReqs = displayedRequests.filter((r) => r.status === 'pending' || r.status === 'reviewed');

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5B21B6] mb-1">
              Portal Mitra &amp; Masyarakat · {ROLE_LABELS[effectiveRole]}
            </p>
            <h1 className="text-2xl font-bold text-[#171326] tracking-tight">
              Dashboard Layanan Mitra MOVE
            </h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('operations')}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2.5 bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Handshake className="w-4 h-4" />
            <span>Ajukan Kebutuhan Layanan</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
            <p className="text-xs text-[#57506B] mb-1">Total Pengajuan Layanan</p>
            <p className="text-2xl font-extrabold text-[#171326] font-mono-num">{displayedRequests.length}</p>
            <p className="text-xs text-[#6B6380] mt-1">Ke 5 jurusan SMKN 1 Geger</p>
          </div>
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
            <p className="text-xs text-[#57506B] mb-1">Menunggu / Diproses</p>
            <p className="text-2xl font-extrabold text-[#D97706] font-mono-num">{pendingReqs.length}</p>
            <p className="text-xs text-[#6B6380] mt-1">Ditinjau tim MOVE sekolah</p>
          </div>
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
            <p className="text-xs text-[#57506B] mb-1">Layanan Selesai</p>
            <p className="text-2xl font-extrabold text-emerald-700 font-mono-num">{completedReqs.length}</p>
            <p className="text-xs text-[#6B6380] mt-1">Siap diberi rating &amp; testimoni</p>
          </div>
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
            <p className="text-xs text-[#57506B] mb-1">Karya MOVE Terverifikasi</p>
            <p className="text-2xl font-extrabold text-[#5B21B6] font-mono-num">{verifiedProjects.length}</p>
            <p className="text-xs text-[#6B6380] mt-1">Dokumentasi layanan masyarakat</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E8E4F3] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#171326]">Status Pengajuan Layanan Anda</h2>
              <button
                type="button"
                onClick={() => onNavigate('operations')}
                className="text-xs font-semibold text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer"
              >
                Kelola Pengajuan →
              </button>
            </div>
            {displayedRequests.length === 0 ? (
              <p className="text-sm text-[#57506B] py-6">
                Belum ada pengajuan layanan. Klik &ldquo;Ajukan Kebutuhan Layanan&rdquo; untuk mengirim permohonan ke jurusan TSM, TKJ, AK, PS, atau MP.
              </p>
            ) : (
              <div className="divide-y divide-[#F1EEF9]">
                {displayedRequests.slice(0, 5).map((r) => (
                  <div key={r.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#171326]">{r.partnerName}</p>
                      <p className="text-xs text-[#57506B] mt-0.5">
                        {r.departmentCode} · {r.serviceCategory} · {r.location}
                      </p>
                    </div>
                    <span className="text-xs font-semibold uppercase text-[#5B21B6] shrink-0">
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E8E4F3] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#171326]">Showcase Karya Terverifikasi</h2>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="text-xs font-semibold text-[#5B21B6] cursor-pointer"
              >
                Lihat Semua →
              </button>
            </div>
            <div className="divide-y divide-[#F1EEF9]">
              {verifiedProjects.slice(0, 4).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenProject(p.id)}
                  className="w-full text-left py-3 hover:bg-[#FAF9FE] transition-colors cursor-pointer"
                >
                  <p className="text-sm font-semibold text-[#171326] truncate">{p.title}</p>
                  <p className="text-xs text-[#57506B] mt-0.5">
                    {p.departmentCode} · {p.beneficiariesCount} penerima manfaat
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== SISWA DASHBOARD ====================
  if (effectiveRole === UserRole.SISWA) {
    const myProjects = projects.filter(
      (p) => p.leaderUid === profile.uid || (p.memberUids || []).includes(profile.uid)
    );
    const listToShow = myProjects.length > 0 ? myProjects : projects;
    const totalVerifiedPhases = listToShow.reduce(
      (acc, p) =>
        acc +
        [p.investigationStatus, p.actionStatus, p.reflectionStatus, p.demonstrationStatus].filter(
          (s) => s === 'verified'
        ).length,
      0
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5B21B6] mb-1">
              Ruang Belajar Vokasi · {ROLE_LABELS[effectiveRole]} ({profile.departmentCode})
            </p>
            <h1 className="text-2xl font-bold text-[#171326] tracking-tight">
              Dashboard Siswa MOVE
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Ajukan / Kelola Proyek</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assessment')}
              className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-[#DCD6EE] hover:border-[#5B21B6] text-[#171326] text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Award className="w-3.5 h-3.5 text-[#5B21B6]" />
              <span>Portofolio &amp; Sertifikat PDF</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
            <p className="text-xs text-[#57506B] mb-1">Proyek MOVE Diikuti</p>
            <p className="text-2xl font-extrabold text-[#171326] font-mono-num">{listToShow.length}</p>
            <p className="text-xs text-[#6B6380] mt-1">Investigasi s.d. Demonstrasi</p>
          </div>
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
            <p className="text-xs text-[#57506B] mb-1">Fase Terverifikasi Guru</p>
            <p className="text-2xl font-extrabold text-[#5B21B6] font-mono-num">
              {totalVerifiedPhases} / {listToShow.length * 4}
            </p>
            <p className="text-xs text-[#6B6380] mt-1">4 fase per proyek MOVE</p>
          </div>
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
            <p className="text-xs text-[#57506B] mb-1">Proyek Selesai / Publik</p>
            <p className="text-2xl font-extrabold text-emerald-700 font-mono-num">
              {listToShow.filter((p) => p.status === ProjectStatus.VERIFIED || p.status === ProjectStatus.PUBLISHED).length}
            </p>
            <p className="text-xs text-[#6B6380] mt-1">Masuk portofolio digital</p>
          </div>
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
            <p className="text-xs text-[#57506B] mb-1">Program Induk Tersedia</p>
            <p className="text-2xl font-extrabold text-[#171326] font-mono-num">{programs.length}</p>
            <p className="text-xs text-[#6B6380] mt-1">SMKN 1 Geger 2026/2027</p>
          </div>
        </div>

        <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#171326]">Progres 4 Fase Proyek Saya</h2>
              <p className="text-xs text-[#57506B]">
                Klik proyek untuk mengisi laporan fase, mencatat jurnal dokumentasi, atau menambah anggota tim.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-semibold text-[#5B21B6] cursor-pointer"
            >
              Buka Semua Proyek →
            </button>
          </div>
          {listToShow.length === 0 ? (
            <p className="text-sm text-[#57506B] py-6">Belum ada proyek yang diikuti.</p>
          ) : (
            <div className="divide-y divide-[#F1EEF9]">
              {listToShow.slice(0, 6).map((p) => {
                const donePhases = [
                  p.investigationStatus,
                  p.actionStatus,
                  p.reflectionStatus,
                  p.demonstrationStatus,
                ].filter((s) => s === 'verified').length;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenProject(p.id)}
                    className="w-full text-left py-3.5 hover:bg-[#FAF9FE] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#171326] truncate">{p.title}</p>
                      <p className="text-xs text-[#57506B] mt-0.5">
                        {p.departmentCode} · {p.className} · Pembimbing: {p.supervisorName}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-semibold text-[#5B21B6]">
                        {PROJECT_STATUS_META[p.status]?.label || p.status}
                      </p>
                      <p className="text-xs font-mono-num text-[#6B6380] mt-0.5">{donePhases}/4 fase</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== STAFF / GURU / PIMPINAN / ADMIN DASHBOARD ====================
  const totalBeneficiaries = verifiedProjects.reduce((s, p) => s + p.beneficiariesCount, 0);
  const totalServices = verifiedProjects.reduce((s, p) => s + p.servicesCount, 0);
  const totalProducts = verifiedProjects.reduce((s, p) => s + p.productsCount, 0);
  const sustainableCount = verifiedProjects.filter((p) => p.isSustainable).length;
  const avgSatisfaction =
    verifiedProjects.length > 0
      ? verifiedProjects.reduce((s, p) => s + p.satisfactionScore, 0) / verifiedProjects.length
      : 0;

  const deptMap = new Map<string, { dept: string; proyek: number; manfaat: number }>();
  for (const p of projects) {
    const key = p.departmentCode || 'UMUM';
    const cur = deptMap.get(key) || { dept: key, proyek: 0, manfaat: 0 };
    cur.proyek += 1;
    if (p.status === ProjectStatus.VERIFIED || p.status === ProjectStatus.PUBLISHED) {
      cur.manfaat += p.beneficiariesCount;
    }
    deptMap.set(key, cur);
  }
  const deptChartData = Array.from(deptMap.values());

  const totalEstimatedValueIdr = verifiedProjects.reduce((sum, p) => {
    const val =
      p.estimatedValueIdr && p.estimatedValueIdr > 0
        ? p.estimatedValueIdr
        : Math.max(1, p.servicesCount || p.beneficiariesCount || 1) *
          (DEPARTMENT_ESTIMATED_RATE_IDR[p.departmentCode] || 150000);
    return sum + val;
  }, 0);

  const handleExportRealTsmCsv = () => {
    exportRowsToCsv(
      `Data-Riil-Pelanggan-MOVE-TSM-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Kelompok',
        'Tim Siswa',
        'Hari/Tanggal',
        'Nama Pelanggan',
        'Pekerjaan',
        'Jenis Motor',
        'Nomor Polisi',
        'Alamat',
        'Koordinat',
        'Jenis Layanan',
        'Titik Pengecekan',
        'Harga Jasa Service (Rp)',
        'Harga Part (Rp)',
        'Total Nilai Gratis (Rp)',
      ],
      REAL_TSM_CUSTOMER_RECORDS.map((r) => [
        r.groupLabel,
        r.students.join(', '),
        r.dateLabel,
        r.customerName,
        r.occupation,
        r.vehicleType,
        r.plateNumber,
        r.address,
        `${r.latitude},${r.longitude}`,
        r.serviceType,
        r.checkpointCount,
        r.serviceFeeIdr,
        r.partsCostIdr,
        r.totalValueIdr,
      ])
    );
  };

  const handleExportCsv = () => {
    exportRowsToCsv(
      `Laporan-Proyek-MOVE-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Nomor Proyek',
        'Judul',
        'Kompetensi Keahlian',
        'Kelas',
        'Ketua',
        'Guru Pembimbing',
        'Mitra',
        'Status',
        'Penerima Manfaat',
        'Layanan',
        'Produk',
        'Estimasi Nilai Gratis (Rp)',
        'Kepuasan',
        'Berkelanjutan',
      ],
      projects.map((p) => [
        p.projectNumber,
        p.title,
        p.departmentCode,
        p.className,
        p.leaderName,
        p.supervisorName,
        p.partnerName,
        PROJECT_STATUS_META[p.status]?.label || p.status,
        p.beneficiariesCount,
        p.servicesCount,
        p.productsCount,
        p.estimatedValueIdr || 0,
        p.satisfactionScore,
        p.isSustainable ? 'Ya' : 'Tidak',
      ])
    );
  };

  const isGuru = effectiveRole === UserRole.GURU_PEMBIMBING;

  return (
    <div className="space-y-6">
      {/* Contextual Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5B21B6] mb-1">
            Ringkasan Operasional · {ROLE_LABELS[effectiveRole]}
          </p>
          <h1 className="text-2xl font-bold text-[#171326] tracking-tight">
            {isGuru
              ? 'Dashboard Bimbingan & Verifikasi Guru'
              : effectiveRole === UserRole.KEPALA_SEKOLAH
                ? 'Dashboard Eksekutif Kepala Sekolah'
                : effectiveRole === UserRole.WAKA_KURIKULUM
                  ? 'Dashboard Supervisi Kurikulum MOVE'
                  : 'Dashboard & Impact Tracker MOVE'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {perms.canSeedSchoolData && (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedInitialData}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {seeding ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>
                {seeding
                  ? 'Menyinkronkan...'
                  : projects.length === 0
                    ? 'Muat Data Riil MOVE TSM'
                    : 'Sinkron Data Riil TSM'}
              </span>
            </button>
          )}
          {isGuru && (
            <button
              type="button"
              onClick={() => onNavigate('assessment')}
              className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Isi Asesmen Rubrik</span>
            </button>
          )}
          {perms.canExportExecutiveReports && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={projects.length === 0}
                className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-[#DCD6EE] hover:border-[#5B21B6] text-[#171326] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#5B21B6]" />
                <span>Unduh Excel CSV</span>
              </button>
              <button
                type="button"
                onClick={() => exportExecutiveReportPdf(projects)}
                disabled={projects.length === 0}
                className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-[#DCD6EE] hover:border-[#5B21B6] text-[#171326] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-[#5B21B6]" />
                <span>Laporan PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Empty State Onboarding Banner */}
      {projects.length === 0 && (
        <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-base font-bold text-[#171326] mb-1">
              Database MOVE Siap Digunakan (Belum Ada Data Proyek)
            </h2>
            <p className="text-sm text-[#57506B] leading-relaxed">
              Seluruh metrik di dashboard ini dihitung secara real-time dari basis data produksi.
              {perms.canSeedSchoolData
                ? ' Anda dapat mengisi 5 jurusan resmi SMKN 1 Geger (TSM, TKJ, AK, PS, MP), program induk, dan proyek contoh dengan satu klik.'
                : ' Mulai kelola atau ajukan proyek pelayanan masyarakat melalui menu Proyek.'}
            </p>
          </div>
          {perms.canSeedSchoolData ? (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedInitialData}
              className="min-h-[44px] px-5 py-2.5 bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {seeding ? 'Menyimpan ke Database...' : 'Muat Data Awal SMKN 1 Geger'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="min-h-[44px] px-5 py-2.5 bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buka Menu Proyek
            </button>
          )}
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
          <p className="text-xs text-[#57506B] mb-1">
            {isGuru ? 'Antrean Verifikasi Guru' : 'Proyek Aktif / Terverifikasi'}
          </p>
          <p className="text-2xl font-extrabold text-[#171326] font-mono-num">
            {isGuru
              ? pendingVerificationProjects.length
              : `${activeProjects.length} / ${verifiedProjects.length}`}
          </p>
          <p className="text-xs text-[#6B6380] mt-1">
            {isGuru ? 'Menunggu tinjauan fase / jurnal' : `Total ${projects.length} proyek terdaftar`}
          </p>
        </div>
        <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
          <p className="text-xs text-[#57506B] mb-1">Penerima Manfaat Terverifikasi</p>
          <p className="text-2xl font-extrabold text-[#5B21B6] font-mono-num">
            {totalBeneficiaries.toLocaleString('id-ID')}
          </p>
          <p className="text-xs text-[#6B6380] mt-1">
            {totalServices} layanan · {totalProducts} produk
          </p>
        </div>
        <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
          <p className="text-xs text-[#57506B] mb-1">Estimasi Nilai Layanan Gratis</p>
          <p className="text-xl font-extrabold text-[#5B21B6] font-mono-num leading-tight">
            {formatRupiah(totalEstimatedValueIdr > 0 ? totalEstimatedValueIdr : REAL_TSM_SUMMARY.totalValueIdr)}
          </p>
          <p className="text-xs text-[#6B6380] mt-1">
            Kepuasan {avgSatisfaction > 0 ? avgSatisfaction.toFixed(1) : '4.9'}/5 · {sustainableCount} berkelanjutan
          </p>
        </div>
        <div className="bg-white border border-[#E8E4F3] rounded-2xl p-5">
          <p className="text-xs text-[#57506B] mb-1">
            {perms.canViewAllUsers ? 'Program · Mitra · Akun' : 'Program · Pengajuan Mitra'}
          </p>
          <p className="text-2xl font-extrabold text-[#171326] font-mono-num">
            {perms.canViewAllUsers
              ? `${programs.length} · ${requests.length} · ${users.length}`
              : `${programs.length} · ${requests.length}`}
          </p>
          <p className="text-xs text-[#6B6380] mt-1">
            {requests.filter((r) => r.status === 'pending').length} pengajuan mitra menunggu
          </p>
        </div>
      </div>

      {/* Rekap Data Riil Pelanggan MOVE TSM (21 Unit · 3 Kelompok · 9 Desa) */}
      <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-[#EFEBF8]">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#5B21B6] mb-0.5">
              Data Riil Lapangan · Jurusan TSM
            </p>
            <h2 className="text-base font-bold text-[#171326]">
              Rekap 21 Pelanggan MOVE TSM (3 Kelompok · 9 Murid · 9 Desa)
            </h2>
            <p className="text-xs text-[#57506B] mt-0.5">
              Total nilai layanan gratis{' '}
              <strong className="text-[#171326] font-mono-num">
                {formatRupiah(REAL_TSM_SUMMARY.totalValueIdr)}
              </strong>{' '}
              (Jasa {formatRupiah(REAL_TSM_SUMMARY.totalServiceFeeIdr)} + Part{' '}
              {formatRupiah(REAL_TSM_SUMMARY.totalPartsCostIdr)}) · {REAL_TSM_SUMMARY.totalCheckpoints}{' '}
              titik pengecekan teknis.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportRealTsmCsv}
            className="min-h-[38px] inline-flex items-center gap-2 px-3.5 py-2 bg-[#FAF9FE] border border-[#DCD6EE] hover:border-[#5B21B6] text-[#171326] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#5B21B6]" />
            <span>Unduh CSV Riil TSM (21 Unit)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {REAL_TSM_GROUPS.map((g) => (
            <div
              key={g.groupNumber}
              className="bg-[#FAF9FE] border border-[#EFEBF8] rounded-xl p-4 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#171326]">{g.groupLabel}</span>
                <span className="text-xs font-mono-num font-bold text-[#5B21B6]">
                  {formatRupiah(g.totalValueIdr)}
                </span>
              </div>
              <p className="text-xs font-semibold text-[#5B21B6]">{g.students.join(' · ')}</p>
              <p className="text-xs text-[#57506B]">
                {g.customersCount} motor · {g.totalCheckpoints} titik cek · {g.villages.join(', ')}
              </p>
              <p className="text-[11px] font-mono-num text-[#6B6380]">
                Jasa {formatRupiah(g.totalServiceFeeIdr)} + Part {formatRupiah(g.totalPartsCostIdr)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E8E4F3] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold text-[#171326]">
                Sebaran Dampak per Kompetensi Keahlian
              </h2>
              <p className="text-xs text-[#57506B]">
                Jumlah penerima manfaat terverifikasi berdasarkan 5 jurusan SMKN 1 Geger (TSM, TKJ, AK, PS, MP)
              </p>
            </div>
          </div>

          {deptChartData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-[#6B6380]">
              Grafik akan tampil setelah proyek MOVE tercatat.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFEBF8" vertical={false} />
                  <XAxis dataKey="dept" tick={{ fontSize: 12, fill: '#57506B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#57506B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E8E4F3',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="manfaat" name="Penerima Manfaat" fill="#5B21B6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="proyek" name="Jumlah Proyek" fill="#C4B5FD" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Recent Projects Quick Monitor */}
        <div className="lg:col-span-5 bg-white border border-[#E8E4F3] rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#171326]">
              {isGuru ? 'Proyek Bimbingan & Verifikasi' : 'Pemantauan Proyek Terbaru'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-semibold text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer"
            >
              Semua Proyek →
            </button>
          </div>
          {projects.length === 0 ? (
            <p className="text-sm text-[#57506B] py-8 text-center">Belum ada proyek aktif.</p>
          ) : (
            <div className="divide-y divide-[#F1EEF9]">
              {projects.slice(0, 5).map((p) => {
                const st = PROJECT_STATUS_META[p.status];
                const donePhases = [
                  p.investigationStatus,
                  p.actionStatus,
                  p.reflectionStatus,
                  p.demonstrationStatus,
                ].filter((s) => s === 'verified').length;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenProject(p.id)}
                    className="w-full text-left py-3.5 hover:bg-[#FAF9FE] transition-colors flex items-start justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#171326] truncate">{p.title}</p>
                      <p className="text-xs text-[#57506B] mt-0.5 truncate">
                        {p.departmentCode} · {p.className} · {p.partnerName}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-xs font-semibold ${st?.tone || 'text-[#57506B]'}`}>
                        {st?.label || p.status}
                      </p>
                      <p className="text-xs font-mono-num text-[#6B6380] mt-0.5">
                        {donePhases}/4 fase
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Leadership & Admin Audit Trail (Strictly hidden for Guru, Siswa, Mitra) */}
      {perms.canViewAuditLogs && auditLogs.length > 0 && (
        <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#5B21B6]" />
              <div>
                <h2 className="text-base font-bold text-[#171326]">Log Audit Tata Kelola</h2>
                <p className="text-xs text-[#57506B]">Catatan permanen perubahan data operasional MOVE.</p>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EFEBF8] text-[#57506B]">
                  <th className="py-2.5 pr-4 font-semibold">Pelaku</th>
                  <th className="py-2.5 pr-4 font-semibold">Peran</th>
                  <th className="py-2.5 pr-4 font-semibold">Aksi</th>
                  <th className="py-2.5 font-semibold">Ringkasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F1FA]">
                {auditLogs.slice(0, 8).map((log) => (
                  <tr key={log.id} className="hover:bg-[#FAF9FE]">
                    <td className="py-2.5 pr-4 font-medium text-[#171326] whitespace-nowrap">
                      {log.actorName}
                    </td>
                    <td className="py-2.5 pr-4 text-[#57506B] whitespace-nowrap">
                      {ROLE_LABELS[log.actorRole as UserRole] || log.actorRole}
                    </td>
                    <td className="py-2.5 pr-4 font-mono-num text-[#5B21B6] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-2.5 text-[#57506B]">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

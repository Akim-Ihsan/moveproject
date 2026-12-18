export enum UserRole {
  SUPER_ADMIN = 'super_admin',
  ADMIN_SEKOLAH = 'admin_sekolah',
  KEPALA_SEKOLAH = 'kepala_sekolah',
  WAKA_KURIKULUM = 'waka_kurikulum',
  GURU_PEMBIMBING = 'guru_pembimbing',
  SISWA = 'siswa',
  MITRA = 'mitra',
}

export enum ProjectStatus {
  DRAFT = 'draft',
  SUBMITTED = 'submitted',
  REVISION = 'revision',
  APPROVED = 'approved',
  IN_PROGRESS = 'in_progress',
  MONITORING = 'monitoring',
  COMPLETED = 'completed',
  VERIFIED = 'verified',
  PUBLISHED = 'published',
  REJECTED = 'rejected',
}

export enum MovePhase {
  INVESTIGATION = 'investigation',
  ACTION = 'action',
  REFLECTION = 'reflection',
  DEMONSTRATION = 'demonstration',
}

export type PhaseStatus = 'pending' | 'submitted' | 'revision' | 'verified';
export type PhaseRecordStatus = 'draft' | 'submitted' | 'revision' | 'verified';

export interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  role: UserRole;
  departmentCode: string;
  className: string;
  nisNip: string;
  status: 'active' | 'inactive';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone: string;
  address: string;
}

export interface MasterItem {
  id: string;
  entityType: 'department' | 'class' | 'academic_year' | 'semester' | 'category' | 'partner' | 'location';
  code: string;
  name: string;
  meta: string;
  active: boolean;
  createdBy: string;
}

export interface MoveProgram {
  id: string;
  code: string;
  name: string;
  objective: string;
  targetAudience: string;
  description: string;
  picName: string;
  departmentCode: string;
  period: string;
  successIndicator: string;
  status: 'draft' | 'active' | 'archived';
  createdBy: string;
}

export interface MoveProject {
  id: string;
  projectNumber: string;
  title: string;
  category: string;
  programId: string;
  departmentCode: string;
  className: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  leaderUid: string;
  leaderName: string;
  supervisorUid: string;
  supervisorName: string;
  partnerName: string;
  location: string;
  latitude?: number | null;
  longitude?: number | null;
  startDate: string;
  endDate: string;
  problemStatement: string;
  proposedSolution: string;
  targetOutput: string;
  successIndicator: string;
  beneficiariesCount: number;
  servicesCount: number;
  productsCount: number;
  studentsCount?: number;
  estimatedValueIdr?: number;
  satisfactionScore: number;
  isSustainable: boolean;
  status: ProjectStatus;
  coverImage: string;
  memberUids: string[];
  investigationStatus: PhaseStatus;
  actionStatus: PhaseStatus;
  reflectionStatus: PhaseStatus;
  demonstrationStatus: PhaseStatus;
  createdBy: string;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  uid: string;
  name: string;
  nis: string;
  className: string;
  roleInTeam: string;
  contributionSummary: string;
  addedBy: string;
}

export interface PhaseRecord {
  id: string;
  projectId: string;
  phase: MovePhase;
  summary: string;
  details: string;
  findings: string;
  evidenceNote: string;
  photoPreview?: string;
  photoTag?: MovePhase | '';
  status: PhaseRecordStatus;
  teacherFeedback: string;
  verifiedBy: string;
  authorUid: string;
  authorName: string;
}

export interface ProjectJournal {
  id: string;
  projectId: string;
  date: string;
  activityTitle: string;
  location: string;
  participantsText: string;
  result: string;
  obstacles: string;
  solution: string;
  followUp: string;
  docCategory: string;
  docCaption: string;
  photoPreview: string;
  privacy: 'internal' | 'public_approved';
  verificationStatus: 'pending' | 'approved' | 'revision';
  teacherFeedback: string;
  authorUid: string;
  authorName: string;
}

export interface ProjectAssessment {
  id: string;
  projectId: string;
  projectTitle: string;
  departmentCode: string;
  studentUid: string;
  studentName: string;
  nis: string;
  assessorUid: string;
  assessorName: string;
  hardTechnical: number;
  hardTools: number;
  hardQuality: number;
  hardProblemSolving: number;
  softCommunication: number;
  softTeamwork: number;
  softDiscipline: number;
  softResponsibility: number;
  softCreativity: number;
  softInitiative: number;
  softEthics: number;
  refReflection: number;
  refSelfEval: number;
  refComprehension: number;
  refImprovement: number;
  hardAvg: number;
  softAvg: number;
  reflectiveAvg: number;
  finalScore: number;
  predicate: string;
  notes: string;
  certificateCode: string;
}

export interface CommunityRequest {
  id: string;
  requesterUid: string;
  partnerName: string;
  organizationType: string;
  departmentCode: string;
  serviceCategory: string;
  location: string;
  latitude?: number | null;
  longitude?: number | null;
  description: string;
  urgency: 'normal' | 'prioritas';
  status: 'pending' | 'reviewed' | 'matched' | 'completed' | 'declined';
  rating: number;
  testimonial: string;
}

export interface CmsContent {
  id: string;
  contentType: 'news' | 'gallery' | 'achievement' | 'testimonial' | 'resource' | 'showcase';
  title: string;
  excerpt: string;
  body: string;
  category: string;
  imageUrl: string;
  authorName: string;
  eventDate: string;
  published: boolean;
  featured: boolean;
  createdBy: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
}

export interface EditableMoveStage {
  order: string;
  title: string;
  indonesianTitle: string;
  shortDesc: string;
  focus: string;
  deliverable: string;
  verification: string;
}

export interface EditablePartnerSchool {
  id: string;
  name: string;
  location: string;
  program: string;
  logo: string;
  website: string;
}

export interface PortalConfig {
  id: string;
  heroEyebrow: string;
  heroLine1: string;
  heroLine2: string;
  heroLine3: string;
  heroDescription: string;
  heroBadge: string;
  heroImage: string;
  aboutHeading: string;
  aboutParagraph1: string;
  aboutParagraph2: string;
  aboutQuote: string;
  aboutImage: string;
  hubName: string;
  hubShortLabel: string;
  hubBadgeLabel: string;
  hubAddress: string;
  hubLat: number;
  hubLng: number;
  activeDepartments: string[];
  stagesJson: string;
  partnerSchoolsJson: string;
  footerTagline: string;
  footerCopyright: string;
  allowPublicRequests: boolean;
  serviceRecordsSeeded: boolean;
  updatedBy?: string;
}

export interface FieldServiceRecord {
  id: string;
  departmentCode: string;
  groupNumber: number;
  groupLabel: string;
  students: string[];
  dateIso: string;
  dateLabel: string;
  customerName: string;
  occupation: string;
  vehicleType: string;
  plateNumber: string;
  serviceSummary: string;
  address: string;
  villageShort: string;
  latitude: number;
  longitude: number;
  checkpointCount: number;
  serviceFeeIdr: number;
  partsCostIdr: number;
  totalValueIdr: number;
  storyId: string;
  photoUrl: string;
  notes: string;
  published: boolean;
  createdBy: string;
}

export const GENERATED_ASSETS = {
  hero: '/src/assets/move-official/pengaturan/hero_69a911217cfe12d0c947.png',
  automotive: '/src/assets/move-official/pengaturan/tentang_5c142611aafc5582ae76.jpg',
  electrical: '/src/assets/move-official/pengaturan/tentang_5c142611aafc5582ae76.jpg',
  digitalUmkm: '/src/assets/images/showcase_digital_umkm_1797503850896.jpg',
  crest: '/src/assets/images/crest_smkn1_geger_1797503853905.jpg',
} as const;

export const SMKN1_GEGER_DEPARTMENTS = [
  {
    code: 'TSM',
    name: 'Teknik Sepeda Motor',
    meta: 'Bengkel keliling, tune-up berkala & keselamatan berkendara warga',
    classes: ['X TSM 1', 'X TSM 2', 'XI TSM 1', 'XI TSM 2', 'XII TSM 1', 'XII TSM 2'],
    serviceCategories: [
      'Servis Berkala & Tune-Up Sepeda Motor',
      'Pemeriksaan CVT, Oli Mesin, Filter Udara & Pengereman',
      'Bengkel Keliling & Edukasi Keselamatan Berkendara',
      'Perawatan Sistem Injeksi & Kelistrikan Sepeda Motor',
    ],
    sampleTitle: 'Contoh: Servis Sepeda Motor Keliling & Cek 4 Item Utama Warga Desa Uteran',
    samplePartner: 'Contoh: Pemerintah Desa / Kelompok Tani / Warga RT setempat',
    sampleProblem: 'Contoh: Banyak sepeda motor warga belum diservis berkala sehingga performa CVT menurun dan rem kurang optimal.',
    sampleSolution: 'Contoh: Membuka layanan tune-up sesuai SOP meliputi pembersihan CVT, cek oli mesin, filter udara, dan sistem pengereman.',
    sampleOutput: 'Contoh: 50 unit sepeda motor terlayani + kartu perawatan berkala',
    sampleIndicator: 'Contoh: 100% unit lolos uji jalan & kepuasan warga >= 4.5/5',
  },
  {
    code: 'TKJ',
    name: 'Teknik Komputer Jaringan',
    meta: 'Instalasi jaringan Wi-Fi desa, perawatan komputer & layanan IT',
    classes: ['X TKJ 1', 'X TKJ 2', 'XI TKJ 1', 'XI TKJ 2', 'XII TKJ 1', 'XII TKJ 2'],
    serviceCategories: [
      'Instalasi & Optimalisasi Jaringan Wi-Fi / LAN',
      'Perawatan & Servis Komputer / Laptop',
      'Kesiapan Lab Komputer & Perangkat ANBK Sekolah',
      'Pendampingan Infrastruktur IT Desa & UMKM',
    ],
    sampleTitle: 'Contoh: Optimalisasi Jaringan Wi-Fi & Perawatan Lab Komputer SDN 2 Geger',
    samplePartner: 'Contoh: SD Negeri / Balai Desa / Perpustakaan Desa',
    sampleProblem: 'Contoh: Koneksi jaringan ruang layanan sering terputus dan beberapa unit PC melambat saat digunakan.',
    sampleSolution: 'Contoh: Crimping ulang jalur UTP, konfigurasi router/VLAN stabil, serta pembersihan dan instalasi ulang perangkat.',
    sampleOutput: 'Contoh: 15 unit PC siap pakai & jaringan Wi-Fi stabil',
    sampleIndicator: 'Contoh: Stabilitas koneksi >= 99% & panduan troubleshooting diserahkan',
  },
  {
    code: 'AK',
    name: 'Akuntansi',
    meta: 'Pendampingan pembukuan kas, laporan keuangan UMKM & BUMDes',
    classes: ['X AK 1', 'X AK 2', 'XI AK 1', 'XI AK 2', 'XII AK 1', 'XII AK 2'],
    serviceCategories: [
      'Pendampingan Pembukuan Kas UMKM & BUMDes',
      'Penyusunan Laporan Keuangan Sederhana',
      'Perhitungan Harga Pokok Produksi (HPP) & Laba Rugi',
      'Pelatihan Pencatatan Transaksi Usaha Harian',
    ],
    sampleTitle: 'Contoh: Pendampingan Pembukuan Kas & Laporan Laba Rugi UMKM Desa Jatisari',
    samplePartner: 'Contoh: Paguyuban UMKM / BUMDes / Koperasi Warga',
    sampleProblem: 'Contoh: Pelaku UMKM masih mencampur keuangan rumah tangga dengan kas usaha sehingga sulit menghitung laba bersih.',
    sampleSolution: 'Contoh: Pembuatan template buku kas harian digital, penghitungan HPP, dan pendampingan pencatatan transaksi rutin.',
    sampleOutput: 'Contoh: 20 UMKM memiliki buku kas & laporan keuangan bulanan',
    sampleIndicator: 'Contoh: >= 85% pelaku UMKM mampu mencatat transaksi secara mandiri',
  },
  {
    code: 'PS',
    name: 'Perbankan Syariah',
    meta: 'Edukasi literasi keuangan syariah, tabungan & pengelolaan dana koperasi',
    classes: ['X PS 1', 'X PS 2', 'XI PS 1', 'XI PS 2', 'XII PS 1', 'XII PS 2'],
    serviceCategories: [
      'Edukasi Literasi & Inklusi Keuangan Syariah',
      'Pendampingan Tata Kelola Koperasi / BMT Syariah',
      'Pengelolaan Kas & Pembukuan ZIS Masjid / Desa',
      'Simulasi Tabungan & Pembiayaan Usaha Bebas Riba',
    ],
    sampleTitle: 'Contoh: Literasi Keuangan Syariah & Penataan Pembukuan ZIS Masjid Desa Geger',
    samplePartner: 'Contoh: Koperasi Syariah / Takmir Masjid / Kelompok Ibu PKK',
    sampleProblem: 'Contoh: Pengelolaan dana tabungan warga dan kas ZIS masih dicatat manual belum terstandar akad dan pelaporannya.',
    sampleSolution: 'Contoh: Sosialisasi prinsip transaksi syariah dan pendampingan format pelaporan kas transparan berbasis akad.',
    sampleOutput: 'Contoh: 1 sistem pencatatan kas syariah & modul edukasi warga',
    sampleIndicator: 'Contoh: Laporan kas transparan terbit rutin & pemahaman peserta meningkat',
  },
  {
    code: 'MP',
    name: 'Manajemen Perkantoran',
    meta: 'Digitalisasi arsip desa, tata persuratan & layanan administrasi publik',
    classes: ['X MP 1', 'X MP 2', 'XI MP 1', 'XI MP 2', 'XII MP 1', 'XII MP 2'],
    serviceCategories: [
      'Digitalisasi Arsip & Dokumen Balai Desa',
      'Penataan Tata Persuratan & Administrasi Publik',
      'Pendampingan Pelayanan Prima & Front Office',
      'Inventarisasi Aset & Tata Kelola Kantor UMKM / Lembaga',
    ],
    sampleTitle: 'Contoh: Digitalisasi Arsip Surat & Penataan Administrasi Balai Desa Geger',
    samplePartner: 'Contoh: Pemerintah Desa / Sekretariat Sekolah / Lembaga Masyarakat',
    sampleProblem: 'Contoh: Arsip surat masuk-keluar dan dokumen kependudukan belum terindeks digital sehingga pencarian memakan waktu lama.',
    sampleSolution: 'Contoh: Klasifikasi ulang map arsip fisik, pemindaian dokumen ke folder terindeks, dan penyusunan SOP persuratan.',
    sampleOutput: 'Contoh: 500 dokumen terarsip digital & buku indeks arsip desa',
    sampleIndicator: 'Contoh: Waktu pencarian surat turun dari 15 menit menjadi < 2 menit',
    defaultRatePerServiceIdr: 250000,
  },
] as const;

export const DEPARTMENT_ESTIMATED_RATE_IDR: Record<string, number> = {
  TSM: 150000,
  TKJ: 250000,
  AK: 350000,
  PS: 300000,
  MP: 250000,
};

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.round(amount || 0)));
}

export type Smkn1DepartmentCode = (typeof SMKN1_GEGER_DEPARTMENTS)[number]['code'];

export function getDepartmentPreset(code: string) {
  return SMKN1_GEGER_DEPARTMENTS.find((d) => d.code === code) || SMKN1_GEGER_DEPARTMENTS[0];
}

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.SUPER_ADMIN]: 'Super Admin',
  [UserRole.ADMIN_SEKOLAH]: 'Admin Sekolah',
  [UserRole.KEPALA_SEKOLAH]: 'Kepala Sekolah',
  [UserRole.WAKA_KURIKULUM]: 'Waka Kurikulum',
  [UserRole.GURU_PEMBIMBING]: 'Guru Pembimbing',
  [UserRole.SISWA]: 'Siswa',
  [UserRole.MITRA]: 'Mitra / Masyarakat',
};

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; tone: string }> = {
  [ProjectStatus.DRAFT]: { label: 'Draft', tone: 'text-slate-600' },
  [ProjectStatus.SUBMITTED]: { label: 'Diajukan', tone: 'text-violet-700' },
  [ProjectStatus.REVISION]: { label: 'Perlu Revisi', tone: 'text-amber-700' },
  [ProjectStatus.APPROVED]: { label: 'Disetujui', tone: 'text-indigo-700' },
  [ProjectStatus.IN_PROGRESS]: { label: 'Pelaksanaan', tone: 'text-violet-700' },
  [ProjectStatus.MONITORING]: { label: 'Monitoring', tone: 'text-sky-700' },
  [ProjectStatus.COMPLETED]: { label: 'Selesai', tone: 'text-emerald-700' },
  [ProjectStatus.VERIFIED]: { label: 'Terverifikasi', tone: 'text-emerald-700' },
  [ProjectStatus.PUBLISHED]: { label: 'Dipublikasikan', tone: 'text-violet-800' },
  [ProjectStatus.REJECTED]: { label: 'Ditolak', tone: 'text-rose-700' },
};

export const PHASE_META: Record<MovePhase, { label: string; order: string; subtitle: string }> = {
  [MovePhase.INVESTIGATION]: {
    label: 'Investigation',
    order: '01',
    subtitle: 'Identifikasi masalah, observasi lapangan, analisis kebutuhan, kondisi awal, dan rencana solusi.',
  },
  [MovePhase.ACTION]: {
    label: 'Action',
    order: '02',
    subtitle: 'Pelaksanaan layanan vokasi, jurnal kegiatan, dokumentasi lapangan, kendala, dan penyelesaian.',
  },
  [MovePhase.REFLECTION]: {
    label: 'Reflection',
    order: '03',
    subtitle: 'Refleksi individual siswa, kontribusi nyata, kompetensi keahlian yang diterapkan, dan rencana perbaikan.',
  },
  [MovePhase.DEMONSTRATION]: {
    label: 'Demonstration',
    order: '04',
    subtitle: 'Presentasi hasil, produk/jasa teruji, dokumentasi akhir, dan penyerahan laporan ke sekolah serta mitra.',
  },
};

export const RUBRIC_SCALE_LABELS: Record<number, string> = {
  1: 'Perlu Bimbingan',
  2: 'Mulai Berkembang',
  3: 'Berkembang Sesuai Harapan',
  4: 'Sangat Berkembang',
};

export function scoreToPredicate(score: number): string {
  if (score >= 3.5) return 'Sangat Berkembang';
  if (score >= 2.75) return 'Berkembang Sesuai Harapan';
  if (score >= 2.0) return 'Mulai Berkembang';
  return 'Perlu Bimbingan';
}

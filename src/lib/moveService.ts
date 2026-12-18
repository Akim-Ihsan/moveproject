import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  deleteDoc,
  deleteField,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DEPARTMENT_ESTIMATED_RATE_IDR,
  GENERATED_ASSETS,
  MovePhase,
  ProjectStatus,
  UserRole,
  scoreToPredicate,
  type AuditLog,
  type CmsContent,
  type CommunityRequest,
  type FieldServiceRecord,
  type MasterItem,
  type MoveProgram,
  type MoveProject,
  type PhaseRecord,
  type PhaseRecordStatus,
  type PhaseStatus,
  type PortalConfig,
  type ProjectAssessment,
  type ProjectJournal,
  type ProjectMember,
  type UserProfile,
} from '../types/move';
import {
  DEFAULT_PORTAL_CONFIG,
  buildBaselineFieldServiceRecords,
  formatIndonesianDateLabel,
} from '../data/portalDefaults';

const BOOTSTRAP_ADMIN_EMAIL = 'ihsan.nurkhakim@gmail.com';

function slugId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function logAudit(
  actor: { uid: string; displayName: string; role: string },
  action: string,
  targetCollection: string,
  targetId: string,
  summary: string
): Promise<void> {
  const id = slugId('log');
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      actorUid: actor.uid,
      actorName: actor.displayName.slice(0, 120),
      actorRole: actor.role.slice(0, 40),
      action: action.slice(0, 80),
      targetCollection: targetCollection.slice(0, 64),
      targetId: targetId.slice(0, 128),
      summary: summary.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // Non-blocking for audit secondary write, log structured context
    console.error('Audit log error:', err);
  }
}

export async function ensureUserProfile(firebaseUser: User): Promise<UserProfile> {
  const path = `users/${firebaseUser.uid}`;
  try {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) };
    }
    const isBootstrap =
      firebaseUser.emailVerified && firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL;
    const role = isBootstrap ? UserRole.SUPER_ADMIN : UserRole.SISWA;
    const displayName = (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Pengguna MOVE').slice(0, 120);
    const payload = {
      uid: firebaseUser.uid,
      displayName,
      role,
      departmentCode: isBootstrap ? 'ALL' : 'TSM',
      className: isBootstrap ? 'Manajemen' : 'XI TSM 1',
      nisNip: isBootstrap ? 'ADM-001' : '',
      status: 'active' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, payload);

    // Store isolated PII in private subcollection
    const privateRef = doc(db, 'users', firebaseUser.uid, 'private', 'info');
    await setDoc(privateRef, {
      uid: firebaseUser.uid,
      email: (firebaseUser.email || '').slice(0, 160),
      phone: '',
      address: 'Kabupaten Madiun, Jawa Timur',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return { id: firebaseUser.uid, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: { displayName: string; departmentCode: string; className: string; nisNip: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim().slice(0, 120),
      departmentCode: updates.departmentCode.trim().slice(0, 32),
      className: updates.className.trim().slice(0, 32),
      nisNip: updates.nisNip.trim().slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateUserRole(
  actor: UserProfile,
  targetUid: string,
  newRole: UserRole
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
    if (newRole === UserRole.SUPER_ADMIN || newRole === UserRole.ADMIN_SEKOLAH) {
      await setDoc(doc(db, 'admins', targetUid), {
        uid: targetUid,
        level: newRole,
        grantedBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }
    await logAudit(actor, 'UPDATE_USER_ROLE', 'users', targetUid, `Ubah peran menjadi ${newRole}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ==================== PUBLIC & STAFF FETCHERS ====================

async function safeList<T>(path: string, q: ReturnType<typeof query>): Promise<T[]> {
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

const LEGACY_DEPT_IDS = new Set([
  'mst_department_tkro',
  'mst_department_tbsm',
  'mst_department_titl',
  'mst_department_pplg',
  'mst_department_tjkt',
  'mst_department_akl',
  'mst_category_listrik',
  'mst_category_digital',
]);

// Legacy dummy seed IDs excluded so live statistics and listings strictly reflect real field data
const LEGACY_DUMMY_PROJECT_IDS = new Set([
  'proj_move_2026_01',
  'proj_move_2026_02',
  'proj_move_2026_03',
  'proj_move_2026_04',
]);

const LEGACY_DUMMY_PROGRAM_IDS = new Set([
  'prog_jaringan_desa',
  'prog_umkm_syariah_arsip',
  'prog_listrik_aman',
  'prog_umkm_digital',
]);

const LEGACY_DUMMY_REQUEST_IDS = new Set([
  'req_desa_sareng',
  'req_umkm_keripik',
]);

const LEGACY_DUMMY_CMS_IDS = new Set([
  'cms_news_01',
  'cms_ach_01',
  'cms_res_01',
]);

function normalizeLegacyImage(url: string, fallback: string): string {
  if (!url) return fallback;
  if (url.includes('showcase_electrical_install')) return GENERATED_ASSETS.automotive;
  if (url.includes('hero_move_vocational')) return GENERATED_ASSETS.hero;
  if (url.includes('showcase_automotive_service')) return GENERATED_ASSETS.automotive;
  return url;
}

function normalizeCmsItem(item: CmsContent): CmsContent {
  if (item.id === 'cms_news_01' && /6\s+Kompetensi/i.test(item.title)) {
    return {
      ...item,
      title: 'SMKN 1 Geger Luncurkan Ekosistem MOVE Terintegrasi untuk 5 Kompetensi Keahlian',
      excerpt:
        'Seluruh siswa jurusan TSM, TKJ, Akuntansi, Perbankan Syariah, dan Manajemen Perkantoran kini terhubung dalam pembelajaran vokasi berbasis pelayanan masyarakat.',
      body: 'Program MOVE SMKN 1 Geger menghubungkan proyek kejuruan dari 5 kompetensi keahlian (TSM, TKJ, AK, PS, dan MP) dengan kebutuhan nyata masyarakat Kabupaten Madiun melalui empat fase terstruktur: Investigation, Action, Reflection, dan Demonstration.',
      imageUrl: GENERATED_ASSETS.hero,
    };
  }
  if (item.id === 'cms_ach_01' && /listrik|electrical/i.test(`${item.excerpt} ${item.imageUrl}`)) {
    return {
      ...item,
      title: 'Juara 1 Inovasi Pembelajaran Vokasi Berdampak Tingkat Provinsi Jawa Timur',
      excerpt:
        'Kolaborasi bengkel keliling TSM, layanan jaringan TKJ, serta pendampingan UMKM Akuntansi, Perbankan Syariah, dan Manajemen Perkantoran mengantarkan SMKN 1 Geger meraih penghargaan praktik baik SMK.',
      imageUrl: GENERATED_ASSETS.automotive,
    };
  }
  if (item.id === 'cms_res_01') {
    return {
      ...item,
      excerpt:
        'Buku saku pelaksanaan MOVE bagi guru pembimbing, siswa 5 jurusan (TSM, TKJ, AK, PS, MP), dan mitra masyarakat.',
      imageUrl: normalizeLegacyImage(item.imageUrl, GENERATED_ASSETS.digitalUmkm),
    };
  }
  return {
    ...item,
    imageUrl: normalizeLegacyImage(item.imageUrl, GENERATED_ASSETS.hero),
  };
}

function normalizeProject(p: MoveProject): MoveProject {
  if (p.id === 'proj_move_2026_02' && (p.departmentCode === 'TITL' || /listrik/i.test(p.title))) {
    return {
      ...p,
      title: 'Pendampingan Pembukuan Kas & Laporan Keuangan UMKM Anyaman Jatisari',
      category: 'Akuntansi & Perbankan Syariah',
      departmentCode: 'AK',
      className: 'XI AK 2',
      partnerName: 'Paguyuban Pengrajin Anyaman Desa Jatisari',
      location: 'Sentra Kerajinan Desa Jatisari, Madiun',
      problemStatement:
        'Pelaku UMKM belum memisahkan kas rumah tangga dan usaha serta belum menghitung harga pokok produksi secara sistematis.',
      proposedSolution:
        'Menyusun template pembukuan kas harian, perhitungan HPP, dan pelatihan pencatatan arus kas sederhana bagi 24 perajin.',
      coverImage: GENERATED_ASSETS.digitalUmkm,
    };
  }
  if (p.id === 'proj_move_2026_03' && p.departmentCode === 'PPLG') {
    return {
      ...p,
      title: 'Digitalisasi Arsip Surat & Tata Kelola Layanan Balai Desa Geger',
      category: 'Administrasi & Arsip Desa',
      departmentCode: 'MP',
      className: 'XII MP 1',
      partnerName: 'Pemerintah Desa Geger, Kec. Geger',
      location: 'Kantor Balai Desa Geger, Madiun',
      coverImage: GENERATED_ASSETS.hero,
    };
  }
  const deptMap: Record<string, string> = {
    TBSM: 'TSM',
    TKRO: 'TSM',
    TJKT: 'TKJ',
    AKL: 'AK',
    PPLG: 'MP',
    TITL: 'PS',
  };
  const mappedDept = deptMap[p.departmentCode] || p.departmentCode;
  const mappedClass = p.className
    .replace(/\bTBSM\b/g, 'TSM')
    .replace(/\bTJKT\b/g, 'TKJ')
    .replace(/\bPPLG\b/g, 'MP')
    .replace(/\bTITL\b/g, 'AK')
    .replace(/\bAKL\b/g, 'AK');
  const ratePerUnit = DEPARTMENT_ESTIMATED_RATE_IDR[mappedDept] || 150000;
  const fallbackStudents = Math.max(2, Math.min(5, p.memberUids?.length || 3));
  const fallbackEstimatedValue = Math.max(1, p.servicesCount || p.beneficiariesCount || 1) * ratePerUnit;

  return {
    ...p,
    departmentCode: mappedDept,
    className: mappedClass,
    studentsCount: typeof p.studentsCount === 'number' && p.studentsCount >= 1 ? p.studentsCount : fallbackStudents,
    estimatedValueIdr:
      typeof p.estimatedValueIdr === 'number' && p.estimatedValueIdr >= 0
        ? p.estimatedValueIdr
        : fallbackEstimatedValue,
    coverImage: normalizeLegacyImage(p.coverImage, GENERATED_ASSETS.hero),
  };
}

function normalizeProgram(pr: MoveProgram): MoveProgram {
  if (pr.id === 'prog_terang_aman' || pr.departmentCode === 'TITL') {
    return {
      ...pr,
      code: 'MOVE-TKJ-2026',
      name: 'Klinik Jaringan Wi-Fi & Perawatan Lab Komputer Desa',
      objective:
        'Meningkatkan keandalan infrastruktur jaringan dan perangkat komputer di sekolah dasar serta balai desa.',
      description:
        'Siswa TKJ melaksanakan perapian kabel LAN, konfigurasi router Wi-Fi aman, dan perawatan komputer layanan publik.',
      departmentCode: 'TKJ',
    };
  }
  if (pr.id === 'prog_umkm_digital' || pr.departmentCode === 'PPLG') {
    return {
      ...pr,
      code: 'MOVE-BISMAN-2026',
      name: 'Pendampingan Pembukuan UMKM, Literasi Syariah & Arsip Desa',
      description:
        'Kolaborasi lintas jurusan Akuntansi (AK), Perbankan Syariah (PS), dan Manajemen Perkantoran (MP) untuk penguatan tata kelola ekonomi dan administrasi desa.',
      departmentCode: 'AK',
    };
  }
  if (pr.departmentCode === 'TBSM') {
    return { ...pr, code: 'MOVE-TSM-2026', departmentCode: 'TSM' };
  }
  return pr;
}

function normalizeMasterItems(items: MasterItem[]): MasterItem[] {
  const hasLegacyDepts = items.some((i) => LEGACY_DEPT_IDS.has(i.id));
  if (!hasLegacyDepts) return items;
  const cleaned = items.filter((i) => !LEGACY_DEPT_IDS.has(i.id));
  const officialDepts: MasterItem[] = [
    { id: 'mst_department_tsm', entityType: 'department', code: 'TSM', name: 'Teknik Sepeda Motor', meta: 'Bengkel keliling, tune-up berkala & keselamatan berkendara warga', active: true, createdBy: 'system' },
    { id: 'mst_department_tkj', entityType: 'department', code: 'TKJ', name: 'Teknik Komputer Jaringan', meta: 'Instalasi jaringan Wi-Fi desa, perawatan komputer & layanan IT', active: true, createdBy: 'system' },
    { id: 'mst_department_ak', entityType: 'department', code: 'AK', name: 'Akuntansi', meta: 'Pendampingan pembukuan kas, laporan keuangan UMKM & BUMDes', active: true, createdBy: 'system' },
    { id: 'mst_department_ps', entityType: 'department', code: 'PS', name: 'Perbankan Syariah', meta: 'Edukasi literasi keuangan syariah, tabungan & pengelolaan dana koperasi', active: true, createdBy: 'system' },
    { id: 'mst_department_mp', entityType: 'department', code: 'MP', name: 'Manajemen Perkantoran', meta: 'Digitalisasi arsip desa, tata persuratan & layanan administrasi publik', active: true, createdBy: 'system' },
  ];
  const existingIds = new Set(cleaned.map((i) => i.id));
  return [...officialDepts.filter((d) => !existingIds.has(d.id)), ...cleaned];
}

async function fetchPortalConfigSafe(): Promise<PortalConfig> {
  try {
    const snap = await getDoc(doc(db, 'portal_config', 'public_home'));
    if (snap.exists()) {
      return {
        ...DEFAULT_PORTAL_CONFIG,
        ...(snap.data() as Partial<PortalConfig>),
        id: snap.id,
      };
    }
  } catch (err) {
    console.error('Portal config load fallback:', err);
  }
  return DEFAULT_PORTAL_CONFIG;
}

async function fetchServiceRecordsSafe(includeDrafts: boolean): Promise<FieldServiceRecord[]> {
  try {
    const q = includeDrafts
      ? query(collection(db, 'service_records'), limit(200))
      : query(collection(db, 'service_records'), where('published', '==', true), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FieldServiceRecord, 'id'>) }))
      .sort((a, b) => (b.dateIso || '').localeCompare(a.dateIso || ''));
  } catch (err) {
    console.error('Service records load fallback:', err);
    return [];
  }
}

export async function fetchPublicCatalog(): Promise<{
  projects: MoveProject[];
  programs: MoveProgram[];
  cmsContents: CmsContent[];
  masterItems: MasterItem[];
  testimonials: CommunityRequest[];
  portalConfig: PortalConfig;
  serviceRecords: FieldServiceRecord[];
}> {
  const [
    publishedProjs,
    verifiedProjs,
    programs,
    cmsContents,
    masterItems,
    completedReqs,
    portalConfig,
    serviceRecords,
  ] = await Promise.all([
    safeList<MoveProject>(
      'projects',
      query(collection(db, 'projects'), where('status', '==', 'published'), limit(30))
    ),
    safeList<MoveProject>(
      'projects',
      query(collection(db, 'projects'), where('status', '==', 'verified'), limit(30))
    ),
    safeList<MoveProgram>(
      'programs',
      query(collection(db, 'programs'), where('status', '==', 'active'), limit(30))
    ),
    safeList<CmsContent>(
      'cms_contents',
      query(collection(db, 'cms_contents'), where('published', '==', true), limit(40))
    ),
    safeList<MasterItem>(
      'master_items',
      query(collection(db, 'master_items'), where('active', '==', true), limit(80))
    ),
    safeList<CommunityRequest>(
      'community_requests',
      query(collection(db, 'community_requests'), where('status', '==', 'completed'), limit(20))
    ),
    fetchPortalConfigSafe(),
    fetchServiceRecordsSafe(false),
  ]);

  const projectMap = new Map<string, MoveProject>();
  for (const p of [...publishedProjs, ...verifiedProjs]) {
    if (LEGACY_DUMMY_PROJECT_IDS.has(p.id)) continue;
    projectMap.set(p.id, normalizeProject(p));
  }

  return {
    projects: Array.from(projectMap.values()),
    programs: programs
      .filter((pr) => !LEGACY_DUMMY_PROGRAM_IDS.has(pr.id))
      .map(normalizeProgram),
    cmsContents: cmsContents
      .filter((c) => !LEGACY_DUMMY_CMS_IDS.has(c.id))
      .map(normalizeCmsItem),
    masterItems: normalizeMasterItems(masterItems),
    testimonials: completedReqs.filter(
      (r) => !LEGACY_DUMMY_REQUEST_IDS.has(r.id) && r.rating > 0
    ),
    portalConfig,
    serviceRecords,
  };
}

export async function fetchWorkspaceData(profile: UserProfile): Promise<{
  projects: MoveProject[];
  programs: MoveProgram[];
  masterItems: MasterItem[];
  cmsContents: CmsContent[];
  requests: CommunityRequest[];
  users: UserProfile[];
  auditLogs: AuditLog[];
  portalConfig: PortalConfig;
  serviceRecords: FieldServiceRecord[];
}> {
  const isStaff = [
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN_SEKOLAH,
    UserRole.KEPALA_SEKOLAH,
    UserRole.WAKA_KURIKULUM,
    UserRole.GURU_PEMBIMBING,
  ].includes(profile.role);

  const isLeadership = [
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN_SEKOLAH,
    UserRole.KEPALA_SEKOLAH,
    UserRole.WAKA_KURIKULUM,
  ].includes(profile.role);

  const projectsPromise: Promise<MoveProject[]> = isStaff
    ? safeList<MoveProject>('projects', query(collection(db, 'projects'), limit(80)))
    : Promise.all([
        safeList<MoveProject>(
          'projects',
          query(collection(db, 'projects'), where('leaderUid', '==', profile.uid), limit(30))
        ),
        safeList<MoveProject>(
          'projects',
          query(collection(db, 'projects'), where('memberUids', 'array-contains', profile.uid), limit(30))
        ),
        safeList<MoveProject>(
          'projects',
          query(collection(db, 'projects'), where('status', '==', 'published'), limit(20))
        ),
        safeList<MoveProject>(
          'projects',
          query(collection(db, 'projects'), where('status', '==', 'verified'), limit(20))
        ),
      ]).then((lists) => {
        const map = new Map<string, MoveProject>();
        for (const list of lists) {
          for (const p of list) map.set(p.id, p);
        }
        return Array.from(map.values());
      });

  const programsPromise = isStaff
    ? safeList<MoveProgram>('programs', query(collection(db, 'programs'), limit(50)))
    : safeList<MoveProgram>(
        'programs',
        query(collection(db, 'programs'), where('status', '==', 'active'), limit(30))
      );

  const masterPromise = isStaff
    ? safeList<MasterItem>('master_items', query(collection(db, 'master_items'), limit(120)))
    : safeList<MasterItem>(
        'master_items',
        query(collection(db, 'master_items'), where('active', '==', true), limit(80))
      );

  const cmsPromise = isStaff
    ? safeList<CmsContent>('cms_contents', query(collection(db, 'cms_contents'), limit(60)))
    : safeList<CmsContent>(
        'cms_contents',
        query(collection(db, 'cms_contents'), where('published', '==', true), limit(40))
      );

  const requestsPromise = isStaff
    ? safeList<CommunityRequest>('community_requests', query(collection(db, 'community_requests'), limit(60)))
    : safeList<CommunityRequest>(
        'community_requests',
        query(collection(db, 'community_requests'), where('requesterUid', '==', profile.uid), limit(30))
      );

  const usersPromise = isStaff
    ? safeList<UserProfile>('users', query(collection(db, 'users'), limit(100)))
    : Promise.resolve([profile]);

  const auditPromise = isLeadership
    ? safeList<AuditLog>(
        'audit_logs',
        query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(50))
      )
    : Promise.resolve([]);

  const [
    projects,
    programs,
    masterItems,
    cmsContents,
    requests,
    users,
    auditLogs,
    portalConfig,
    serviceRecords,
  ] = await Promise.all([
    projectsPromise,
    programsPromise,
    masterPromise,
    cmsPromise,
    requestsPromise,
    usersPromise,
    auditPromise,
    fetchPortalConfigSafe(),
    fetchServiceRecordsSafe(isStaff),
  ]);

  return {
    projects: projects
      .filter((p) => !LEGACY_DUMMY_PROJECT_IDS.has(p.id))
      .map(normalizeProject),
    programs: programs
      .filter((pr) => !LEGACY_DUMMY_PROGRAM_IDS.has(pr.id))
      .map(normalizeProgram),
    masterItems: normalizeMasterItems(masterItems),
    cmsContents: cmsContents
      .filter((c) => !LEGACY_DUMMY_CMS_IDS.has(c.id))
      .map(normalizeCmsItem),
    requests: requests.filter((r) => !LEGACY_DUMMY_REQUEST_IDS.has(r.id)),
    users,
    auditLogs,
    portalConfig,
    serviceRecords,
  };
}

export async function fetchProjectDetails(
  projectId: string,
  viewer?: UserProfile,
  project?: MoveProject
): Promise<{
  members: ProjectMember[];
  phases: PhaseRecord[];
  journals: ProjectJournal[];
  assessments: ProjectAssessment[];
}> {
  const isStaff = viewer
    ? [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN_SEKOLAH,
        UserRole.KEPALA_SEKOLAH,
        UserRole.WAKA_KURIKULUM,
        UserRole.GURU_PEMBIMBING,
      ].includes(viewer.role)
    : false;
  const isMember = Boolean(
    viewer &&
      project &&
      (project.leaderUid === viewer.uid ||
        project.supervisorUid === viewer.uid ||
        project.memberUids.includes(viewer.uid))
  );
  const fullAccess = isStaff || isMember;

  try {
    const [mSnap, pSnap, jSnap, aSnap] = await Promise.all([
      fullAccess
        ? getDocs(query(collection(db, 'projects', projectId, 'members'), limit(20)))
        : Promise.resolve(null),
      getDocs(query(collection(db, 'projects', projectId, 'phase_records'), limit(20))),
      fullAccess
        ? getDocs(query(collection(db, 'projects', projectId, 'journals'), limit(50)))
        : getDocs(
            query(
              collection(db, 'projects', projectId, 'journals'),
              where('privacy', '==', 'public_approved'),
              limit(30)
            )
          ),
      isStaff
        ? getDocs(query(collection(db, 'projects', projectId, 'assessments'), limit(30)))
        : viewer
        ? getDocs(
            query(
              collection(db, 'projects', projectId, 'assessments'),
              where('studentUid', '==', viewer.uid),
              limit(5)
            )
          )
        : Promise.resolve(null),
    ]);
    return {
      members: mSnap ? mSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectMember, 'id'>) })) : [],
      phases: pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PhaseRecord, 'id'>) })),
      journals: jSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectJournal, 'id'>) })),
      assessments: aSnap
        ? aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectAssessment, 'id'>) }))
        : [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/details`);
  }
}

export async function fetchStudentPortfolioAssessments(
  projects: MoveProject[],
  studentUid: string,
  isStaff: boolean
): Promise<ProjectAssessment[]> {
  const results: ProjectAssessment[] = [];
  for (const proj of projects.slice(0, 20)) {
    try {
      const q = isStaff
        ? query(collection(db, 'projects', proj.id, 'assessments'), limit(20))
        : query(collection(db, 'projects', proj.id, 'assessments'), where('studentUid', '==', studentUid), limit(5));
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        results.push({ id: d.id, ...(d.data() as Omit<ProjectAssessment, 'id'>) });
      }
    } catch {
      // Skip projects without read access
    }
  }
  return results;
}

// ==================== CRUD MUTATIONS ====================

export async function createMasterItem(
  actor: UserProfile,
  input: Omit<MasterItem, 'id' | 'createdBy'>
): Promise<string> {
  const id = slugId(input.entityType);
  try {
    await setDoc(doc(db, 'master_items', id), {
      entityType: input.entityType,
      code: input.code.trim().slice(0, 40),
      name: input.name.trim().slice(0, 140),
      meta: input.meta.trim().slice(0, 240),
      active: input.active,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'CREATE_MASTER', 'master_items', id, `Tambah master ${input.entityType}: ${input.name}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `master_items/${id}`);
  }
}

export async function deleteMasterItem(actor: UserProfile, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'master_items', id));
    await logAudit(actor, 'DELETE_MASTER', 'master_items', id, `Hapus item master data ${id}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `master_items/${id}`);
  }
}

export async function createProgram(
  actor: UserProfile,
  input: Omit<MoveProgram, 'id' | 'createdBy'>
): Promise<string> {
  const id = slugId('prog');
  try {
    await setDoc(doc(db, 'programs', id), {
      code: input.code.trim().slice(0, 40),
      name: input.name.trim().slice(0, 160),
      objective: input.objective.trim().slice(0, 600),
      targetAudience: input.targetAudience.trim().slice(0, 200),
      description: input.description.trim().slice(0, 1200),
      picName: input.picName.trim().slice(0, 120),
      departmentCode: input.departmentCode.trim().slice(0, 32),
      period: input.period.trim().slice(0, 64),
      successIndicator: input.successIndicator.trim().slice(0, 400),
      status: input.status,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'CREATE_PROGRAM', 'programs', id, `Buat program MOVE ${input.code} - ${input.name}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `programs/${id}`);
  }
}

export async function createProject(
  actor: UserProfile,
  input: {
    title: string;
    category: string;
    programId: string;
    departmentCode: string;
    className: string;
    academicYear: string;
    semester: 'Ganjil' | 'Genap';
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
    coverImage: string;
    studentsCount?: number;
    estimatedValueIdr?: number;
    initialMembers?: Array<{ name: string; nis: string; roleInTeam: string }>;
  }
): Promise<string> {
  const id = slugId('proj');
  const projectNumber = `MOVE-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`;
  const validExtraMembers = (input.initialMembers || [])
    .filter((m) => m.name.trim().length >= 2)
    .slice(0, 4);
  const computedStudentsCount = Math.max(
    2,
    Math.min(5, input.studentsCount || Math.max(2, 1 + validExtraMembers.length))
  );
  const estimatedValueIdr = Math.max(0, Math.min(1000000000, Math.round(input.estimatedValueIdr || 0)));
  const hasValidCoords =
    typeof input.latitude === 'number' &&
    Number.isFinite(input.latitude) &&
    input.latitude >= -90 &&
    input.latitude <= 90 &&
    typeof input.longitude === 'number' &&
    Number.isFinite(input.longitude) &&
    input.longitude >= -180 &&
    input.longitude <= 180;

  try {
    const projectPayload: Record<string, unknown> = {
      projectNumber,
      title: input.title.trim().slice(0, 180),
      category: input.category.trim().slice(0, 80),
      programId: input.programId.slice(0, 128),
      departmentCode: input.departmentCode.slice(0, 32),
      className: input.className.slice(0, 32),
      academicYear: input.academicYear.slice(0, 32),
      semester: input.semester,
      leaderUid: actor.uid,
      leaderName: actor.displayName.slice(0, 120),
      supervisorUid: '',
      supervisorName: input.supervisorName.trim().slice(0, 120),
      partnerName: input.partnerName.trim().slice(0, 160),
      location: input.location.trim().slice(0, 180),
      startDate: input.startDate.slice(0, 20),
      endDate: input.endDate.slice(0, 20),
      problemStatement: input.problemStatement.trim().slice(0, 1000),
      proposedSolution: input.proposedSolution.trim().slice(0, 1000),
      targetOutput: input.targetOutput.trim().slice(0, 600),
      successIndicator: input.successIndicator.trim().slice(0, 600),
      beneficiariesCount: 0,
      servicesCount: 0,
      productsCount: 0,
      studentsCount: computedStudentsCount,
      estimatedValueIdr,
      satisfactionScore: 0,
      isSustainable: false,
      status: ProjectStatus.SUBMITTED,
      coverImage: input.coverImage.slice(0, 300),
      memberUids: [actor.uid],
      investigationStatus: 'pending',
      actionStatus: 'pending',
      reflectionStatus: 'pending',
      demonstrationStatus: 'pending',
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (hasValidCoords && input.latitude != null && input.longitude != null) {
      projectPayload.latitude = Number(input.latitude.toFixed(6));
      projectPayload.longitude = Number(input.longitude.toFixed(6));
    }
    await setDoc(doc(db, 'projects', id), projectPayload);
    await setDoc(doc(db, 'projects', id, 'members', slugId('mem')), {
      projectId: id,
      uid: actor.uid,
      name: actor.displayName.slice(0, 120),
      nis: actor.nisNip.slice(0, 40),
      className: input.className.slice(0, 32),
      roleInTeam: 'Ketua Kelompok',
      contributionSummary: 'Pengusul proyek dan koordinator pelaksanaan 4 tahapan MOVE.',
      addedBy: actor.uid,
      createdAt: serverTimestamp(),
    });
    for (const extra of validExtraMembers) {
      await setDoc(doc(db, 'projects', id, 'members', slugId('mem')), {
        projectId: id,
        uid: slugId('stu'),
        name: extra.name.trim().slice(0, 120),
        nis: extra.nis.trim().slice(0, 40),
        className: input.className.slice(0, 32),
        roleInTeam: (extra.roleInTeam || 'Anggota Kelompok').trim().slice(0, 80),
        contributionSummary: 'Anggota kelompok MOVE (2–5 murid + 1 guru pembimbing).',
        addedBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }
    await logAudit(actor, 'CREATE_PROJECT', 'projects', id, `Ajukan proyek ${projectNumber}: ${input.title}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${id}`);
  }
}

export async function updateProjectStatusAndImpact(
  actor: UserProfile,
  projectId: string,
  updates: {
    status: ProjectStatus;
    location?: string;
    latitude?: number | null;
    longitude?: number | null;
    clearCoordinates?: boolean;
    beneficiariesCount?: number;
    servicesCount?: number;
    productsCount?: number;
    studentsCount?: number;
    estimatedValueIdr?: number;
    satisfactionScore?: number;
    isSustainable?: boolean;
  }
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const payload: Record<string, unknown> = {
      status: updates.status,
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.location === 'string' && updates.location.trim().length > 0) {
      payload.location = updates.location.trim().slice(0, 180);
    }
    const hasValidCoords =
      typeof updates.latitude === 'number' &&
      Number.isFinite(updates.latitude) &&
      updates.latitude >= -90 &&
      updates.latitude <= 90 &&
      typeof updates.longitude === 'number' &&
      Number.isFinite(updates.longitude) &&
      updates.longitude >= -180 &&
      updates.longitude <= 180;
    if (hasValidCoords && updates.latitude != null && updates.longitude != null) {
      payload.latitude = Number(updates.latitude.toFixed(6));
      payload.longitude = Number(updates.longitude.toFixed(6));
    } else if (updates.clearCoordinates) {
      payload.latitude = deleteField();
      payload.longitude = deleteField();
    }
    if (typeof updates.beneficiariesCount === 'number') payload.beneficiariesCount = updates.beneficiariesCount;
    if (typeof updates.servicesCount === 'number') payload.servicesCount = updates.servicesCount;
    if (typeof updates.productsCount === 'number') payload.productsCount = updates.productsCount;
    if (typeof updates.studentsCount === 'number') {
      payload.studentsCount = Math.max(1, Math.min(12, Math.round(updates.studentsCount)));
    }
    if (typeof updates.estimatedValueIdr === 'number') {
      payload.estimatedValueIdr = Math.max(0, Math.min(1000000000, Math.round(updates.estimatedValueIdr)));
    }
    if (typeof updates.satisfactionScore === 'number') payload.satisfactionScore = updates.satisfactionScore;
    if (typeof updates.isSustainable === 'boolean') payload.isSustainable = updates.isSustainable;

    await updateDoc(doc(db, 'projects', projectId), payload);
    await logAudit(actor, 'UPDATE_PROJECT_STATUS', 'projects', projectId, `Status proyek diperbarui ke ${updates.status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function addProjectMember(
  actor: UserProfile,
  projectId: string,
  member: { name: string; nis: string; className: string; roleInTeam: string; contributionSummary: string }
): Promise<string> {
  const id = slugId('mem');
  const memberUid = slugId('stu');
  try {
    await setDoc(doc(db, 'projects', projectId, 'members', id), {
      projectId,
      uid: memberUid,
      name: member.name.trim().slice(0, 120),
      nis: member.nis.trim().slice(0, 40),
      className: member.className.trim().slice(0, 32),
      roleInTeam: member.roleInTeam.trim().slice(0, 80),
      contributionSummary: member.contributionSummary.trim().slice(0, 600),
      addedBy: actor.uid,
      createdAt: serverTimestamp(),
    });
    await logAudit(actor, 'ADD_MEMBER', `projects/${projectId}/members`, id, `Tambah anggota ${member.name}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/members/${id}`);
  }
}

export async function upsertPhaseRecord(
  actor: UserProfile,
  projectId: string,
  phase: MovePhase,
  existingRecord: PhaseRecord | undefined,
  input: {
    summary: string;
    details: string;
    findings: string;
    evidenceNote: string;
    photoPreview?: string;
    photoTag?: MovePhase | '';
  }
): Promise<void> {
  const phaseId = existingRecord?.id || `phase_${phase}`;
  const path = `projects/${projectId}/phase_records/${phaseId}`;
  const phaseField = `${phase}Status` as
    | 'investigationStatus'
    | 'actionStatus'
    | 'reflectionStatus'
    | 'demonstrationStatus';
  const safePhoto = (input.photoPreview ?? existingRecord?.photoPreview ?? '').slice(0, 215000);
  const safeTag: MovePhase | '' = input.photoTag ?? existingRecord?.photoTag ?? phase;

  try {
    if (existingRecord) {
      await updateDoc(doc(db, 'projects', projectId, 'phase_records', phaseId), {
        summary: input.summary.trim().slice(0, 800),
        details: input.details.trim().slice(0, 2000),
        findings: input.findings.trim().slice(0, 1000),
        evidenceNote: input.evidenceNote.trim().slice(0, 500),
        photoPreview: safePhoto,
        photoTag: safeTag,
        status: 'submitted' as PhaseRecordStatus,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'projects', projectId, 'phase_records', phaseId), {
        projectId,
        phase,
        summary: input.summary.trim().slice(0, 800),
        details: input.details.trim().slice(0, 2000),
        findings: input.findings.trim().slice(0, 1000),
        evidenceNote: input.evidenceNote.trim().slice(0, 500),
        photoPreview: safePhoto,
        photoTag: safeTag,
        status: 'submitted' as PhaseRecordStatus,
        teacherFeedback: '',
        verifiedBy: '',
        authorUid: actor.uid,
        authorName: actor.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await updateDoc(doc(db, 'projects', projectId), {
      [phaseField]: 'submitted' as PhaseStatus,
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'SUBMIT_PHASE', path, phaseId, `Kirim laporan fase ${phase} (tag: ${safeTag || phase})`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function verifyPhaseRecord(
  actor: UserProfile,
  projectId: string,
  phaseRecord: PhaseRecord,
  decision: 'verified' | 'revision',
  teacherFeedback: string
): Promise<void> {
  const path = `projects/${projectId}/phase_records/${phaseRecord.id}`;
  const phaseField = `${phaseRecord.phase}Status`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'phase_records', phaseRecord.id), {
      status: decision,
      teacherFeedback: teacherFeedback.trim().slice(0, 600),
      verifiedBy: decision === 'verified' ? actor.displayName.slice(0, 120) : '',
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'projects', projectId), {
      [phaseField]: decision,
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'VERIFY_PHASE', path, phaseRecord.id, `Fase ${phaseRecord.phase}: ${decision}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function addJournalEntry(
  actor: UserProfile,
  projectId: string,
  input: {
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
  }
): Promise<string> {
  const id = slugId('jrn');
  const path = `projects/${projectId}/journals/${id}`;
  try {
    await setDoc(doc(db, 'projects', projectId, 'journals', id), {
      projectId,
      date: input.date.slice(0, 20),
      activityTitle: input.activityTitle.trim().slice(0, 160),
      location: input.location.trim().slice(0, 160),
      participantsText: input.participantsText.trim().slice(0, 240),
      result: input.result.trim().slice(0, 1000),
      obstacles: input.obstacles.trim().slice(0, 600),
      solution: input.solution.trim().slice(0, 600),
      followUp: input.followUp.trim().slice(0, 600),
      docCategory: input.docCategory.slice(0, 60),
      docCaption: input.docCaption.trim().slice(0, 240),
      photoPreview: input.photoPreview.slice(0, 215000),
      privacy: 'internal',
      verificationStatus: 'pending',
      teacherFeedback: '',
      authorUid: actor.uid,
      authorName: actor.displayName.slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'CREATE_JOURNAL', path, id, `Catat jurnal: ${input.activityTitle}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function moderateJournalEntry(
  actor: UserProfile,
  projectId: string,
  journalId: string,
  decision: 'approved' | 'revision',
  privacy: 'internal' | 'public_approved',
  teacherFeedback: string
): Promise<void> {
  const path = `projects/${projectId}/journals/${journalId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'journals', journalId), {
      verificationStatus: decision,
      privacy: decision === 'approved' ? privacy : 'internal',
      teacherFeedback: teacherFeedback.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'MODERATE_JOURNAL', path, journalId, `Moderasi jurnal: ${decision} (${privacy})`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveIndividualAssessment(
  actor: UserProfile,
  project: MoveProject,
  student: { uid: string; name: string; nis: string },
  scores: {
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
    notes: string;
  }
): Promise<string> {
  const hardAvg = Number(
    ((scores.hardTechnical + scores.hardTools + scores.hardQuality + scores.hardProblemSolving) / 4).toFixed(2)
  );
  const softAvg = Number(
    (
      (scores.softCommunication +
        scores.softTeamwork +
        scores.softDiscipline +
        scores.softResponsibility +
        scores.softCreativity +
        scores.softInitiative +
        scores.softEthics) /
      7
    ).toFixed(2)
  );
  const reflectiveAvg = Number(
    ((scores.refReflection + scores.refSelfEval + scores.refComprehension + scores.refImprovement) / 4).toFixed(2)
  );
  const finalScore = Number((hardAvg * 0.4 + softAvg * 0.35 + reflectiveAvg * 0.25).toFixed(2));
  const predicate = scoreToPredicate(finalScore);
  const id = `ass_${student.uid.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const path = `projects/${project.id}/assessments/${id}`;
  const certificateCode = `CERT-MOVE-${project.departmentCode}-${new Date().getFullYear()}-${String(
    Math.floor(1000 + Math.random() * 9000)
  )}`;

  try {
    await setDoc(doc(db, 'projects', project.id, 'assessments', id), {
      projectId: project.id,
      projectTitle: project.title.slice(0, 180),
      departmentCode: project.departmentCode.slice(0, 32),
      studentUid: student.uid.slice(0, 128),
      studentName: student.name.slice(0, 120),
      nis: student.nis.slice(0, 40),
      assessorUid: actor.uid,
      assessorName: actor.displayName.slice(0, 120),
      ...scores,
      notes: scores.notes.trim().slice(0, 800),
      hardAvg,
      softAvg,
      reflectiveAvg,
      finalScore,
      predicate,
      certificateCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(
      actor,
      'SAVE_ASSESSMENT',
      path,
      id,
      `Nilai individual ${student.name}: ${finalScore} (${predicate})`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createCommunityRequest(
  actor: UserProfile,
  input: {
    partnerName: string;
    organizationType: string;
    departmentCode: string;
    serviceCategory: string;
    location: string;
    latitude?: number | null;
    longitude?: number | null;
    description: string;
    urgency: 'normal' | 'prioritas';
  }
): Promise<string> {
  const id = slugId('req');
  const hasValidCoords =
    typeof input.latitude === 'number' &&
    Number.isFinite(input.latitude) &&
    input.latitude >= -90 &&
    input.latitude <= 90 &&
    typeof input.longitude === 'number' &&
    Number.isFinite(input.longitude) &&
    input.longitude >= -180 &&
    input.longitude <= 180;
  try {
    const payload: Record<string, unknown> = {
      requesterUid: actor.uid,
      partnerName: input.partnerName.trim().slice(0, 140),
      organizationType: input.organizationType.trim().slice(0, 80),
      departmentCode: input.departmentCode.slice(0, 32),
      serviceCategory: input.serviceCategory.trim().slice(0, 100),
      location: input.location.trim().slice(0, 180),
      description: input.description.trim().slice(0, 1000),
      urgency: input.urgency,
      status: 'pending',
      rating: 0,
      testimonial: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (hasValidCoords && input.latitude != null && input.longitude != null) {
      payload.latitude = Number(input.latitude.toFixed(6));
      payload.longitude = Number(input.longitude.toFixed(6));
    }
    await setDoc(doc(db, 'community_requests', id), payload);
    await logAudit(actor, 'CREATE_PARTNER_REQUEST', 'community_requests', id, `Pengajuan mitra: ${input.partnerName}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `community_requests/${id}`);
  }
}

export async function createPublicCommunityRequest(
  actor: UserProfile | null,
  input: {
    partnerName: string;
    organizationType: string;
    departmentCode: string;
    serviceCategory: string;
    location: string;
    latitude?: number | null;
    longitude?: number | null;
    description: string;
    urgency: 'normal' | 'prioritas';
  }
): Promise<string> {
  if (actor) {
    return createCommunityRequest(actor, input);
  }
  const id = slugId('pubreq');
  const hasValidCoords =
    typeof input.latitude === 'number' &&
    Number.isFinite(input.latitude) &&
    input.latitude >= -90 &&
    input.latitude <= 90 &&
    typeof input.longitude === 'number' &&
    Number.isFinite(input.longitude) &&
    input.longitude >= -180 &&
    input.longitude <= 180;
  try {
    const payload: Record<string, unknown> = {
      requesterUid: 'public_guest',
      partnerName: input.partnerName.trim().slice(0, 140),
      organizationType: input.organizationType.trim().slice(0, 80),
      departmentCode: input.departmentCode.slice(0, 32),
      serviceCategory: input.serviceCategory.trim().slice(0, 100),
      location: input.location.trim().slice(0, 180),
      description: input.description.trim().slice(0, 1000),
      urgency: input.urgency,
      status: 'pending',
      rating: 0,
      testimonial: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (hasValidCoords && input.latitude != null && input.longitude != null) {
      payload.latitude = Number(input.latitude.toFixed(6));
      payload.longitude = Number(input.longitude.toFixed(6));
    }
    await setDoc(doc(db, 'community_requests', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `community_requests/${id}`);
  }
}

export async function updateCommunityRequestStatus(
  actor: UserProfile,
  requestId: string,
  status: CommunityRequest['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'community_requests', requestId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'UPDATE_REQUEST_STATUS', 'community_requests', requestId, `Status pengajuan mitra -> ${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `community_requests/${requestId}`);
  }
}

export async function submitPartnerFeedback(
  actor: UserProfile,
  requestId: string,
  rating: number,
  testimonial: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'community_requests', requestId), {
      rating: Math.max(1, Math.min(5, rating)),
      testimonial: testimonial.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'SUBMIT_TESTIMONIAL', 'community_requests', requestId, `Penilaian mitra ${rating}/5`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `community_requests/${requestId}`);
  }
}

export async function createCmsContent(
  actor: UserProfile,
  input: Omit<CmsContent, 'id' | 'createdBy'>
): Promise<string> {
  const id = slugId('cms');
  try {
    await setDoc(doc(db, 'cms_contents', id), {
      contentType: input.contentType,
      title: input.title.trim().slice(0, 180),
      excerpt: input.excerpt.trim().slice(0, 400),
      body: input.body.trim().slice(0, 3000),
      category: input.category.trim().slice(0, 80),
      imageUrl: input.imageUrl.trim().slice(0, 220000),
      authorName: input.authorName.trim().slice(0, 120),
      eventDate: input.eventDate.slice(0, 20),
      published: input.published,
      featured: input.featured,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'CREATE_CMS', 'cms_contents', id, `Publikasi CMS (${input.contentType}): ${input.title}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `cms_contents/${id}`);
  }
}

export async function updateCmsContent(
  actor: UserProfile,
  contentId: string,
  input: Omit<CmsContent, 'id' | 'createdBy'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'cms_contents', contentId), {
      contentType: input.contentType,
      title: input.title.trim().slice(0, 180),
      excerpt: input.excerpt.trim().slice(0, 400),
      body: input.body.trim().slice(0, 3000),
      category: input.category.trim().slice(0, 80),
      imageUrl: input.imageUrl.trim().slice(0, 220000),
      authorName: input.authorName.trim().slice(0, 120),
      eventDate: input.eventDate.slice(0, 20),
      published: input.published,
      featured: input.featured,
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'UPDATE_CMS', 'cms_contents', contentId, `Edit konten CMS: ${input.title}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `cms_contents/${contentId}`);
  }
}

export async function deleteCmsContent(actor: UserProfile, contentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'cms_contents', contentId));
    await logAudit(actor, 'DELETE_CMS', 'cms_contents', contentId, `Hapus konten CMS ${contentId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `cms_contents/${contentId}`);
  }
}

export async function toggleCmsPublished(
  actor: UserProfile,
  contentId: string,
  published: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'cms_contents', contentId), {
      published,
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'TOGGLE_CMS_PUBLISH', 'cms_contents', contentId, `CMS published=${published}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `cms_contents/${contentId}`);
  }
}

// ==================== LIVE PUBLIC PORTAL CONFIG & FIELD SERVICE RECORDS ====================

export async function savePortalConfig(
  actor: UserProfile,
  config: Omit<PortalConfig, 'id' | 'updatedBy'>
): Promise<void> {
  const path = 'portal_config/public_home';
  try {
    await setDoc(doc(db, 'portal_config', 'public_home'), {
      heroEyebrow: config.heroEyebrow.trim().slice(0, 120),
      heroLine1: config.heroLine1.trim().slice(0, 60),
      heroLine2: config.heroLine2.trim().slice(0, 60),
      heroLine3: config.heroLine3.trim().slice(0, 60),
      heroDescription: config.heroDescription.trim().slice(0, 500),
      heroBadge: config.heroBadge.trim().slice(0, 120),
      heroImage: config.heroImage.trim().slice(0, 220000),
      aboutHeading: config.aboutHeading.trim().slice(0, 180),
      aboutParagraph1: config.aboutParagraph1.trim().slice(0, 1000),
      aboutParagraph2: config.aboutParagraph2.trim().slice(0, 1000),
      aboutQuote: config.aboutQuote.trim().slice(0, 400),
      aboutImage: config.aboutImage.trim().slice(0, 220000),
      hubName: config.hubName.trim().slice(0, 120),
      hubShortLabel: config.hubShortLabel.trim().slice(0, 40),
      hubBadgeLabel: config.hubBadgeLabel.trim().slice(0, 40),
      hubAddress: config.hubAddress.trim().slice(0, 240),
      hubLat: Math.max(-90, Math.min(90, Number(config.hubLat) || -7.696375)),
      hubLng: Math.max(-180, Math.min(180, Number(config.hubLng) || 111.517137)),
      activeDepartments: config.activeDepartments.slice(0, 8),
      stagesJson: config.stagesJson.slice(0, 10000),
      partnerSchoolsJson: config.partnerSchoolsJson.slice(0, 10000),
      footerTagline: config.footerTagline.trim().slice(0, 160),
      footerCopyright: config.footerCopyright.trim().slice(0, 160),
      allowPublicRequests: Boolean(config.allowPublicRequests),
      serviceRecordsSeeded: Boolean(config.serviceRecordsSeeded),
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
    await logAudit(
      actor,
      'UPDATE_PORTAL_CONFIG',
      'portal_config',
      'public_home',
      'Memperbarui pengaturan tampilan Web Publik MOVE'
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createFieldServiceRecord(
  actor: UserProfile,
  input: Omit<FieldServiceRecord, 'id' | 'createdBy' | 'dateLabel' | 'totalValueIdr'>
): Promise<string> {
  const id = slugId('srv');
  const serviceFee = Math.max(0, Math.round(Number(input.serviceFeeIdr) || 0));
  const partsCost = Math.max(0, Math.round(Number(input.partsCostIdr) || 0));
  const totalValue = serviceFee + partsCost;
  const studentsClean = input.students
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
  const dateIso = input.dateIso.trim().slice(0, 20) || new Date().toISOString().slice(0, 10);
  const dateLabel = formatIndonesianDateLabel(dateIso).slice(0, 40);

  try {
    await setDoc(doc(db, 'service_records', id), {
      departmentCode: (input.departmentCode || 'TSM').trim().slice(0, 32),
      groupNumber: Math.max(1, Math.min(50, Math.round(Number(input.groupNumber) || 1))),
      groupLabel: (input.groupLabel || `Kelompok ${input.groupNumber || 1}`).trim().slice(0, 60),
      students: studentsClean,
      dateIso,
      dateLabel,
      customerName: input.customerName.trim().slice(0, 120),
      occupation: (input.occupation || 'Warga').trim().slice(0, 80),
      vehicleType: input.vehicleType.trim().slice(0, 120),
      plateNumber: input.plateNumber.trim().slice(0, 40),
      serviceSummary: input.serviceSummary.trim().slice(0, 240),
      address: input.address.trim().slice(0, 240),
      villageShort: input.villageShort.trim().slice(0, 120),
      latitude: Math.max(-90, Math.min(90, Number(input.latitude) || -7.696375)),
      longitude: Math.max(-180, Math.min(180, Number(input.longitude) || 111.517137)),
      checkpointCount: Math.max(0, Math.min(20, Math.round(Number(input.checkpointCount) || 0))),
      serviceFeeIdr: serviceFee,
      partsCostIdr: partsCost,
      totalValueIdr: totalValue,
      storyId: (input.storyId || '').trim().slice(0, 128),
      photoUrl: (input.photoUrl || '').trim().slice(0, 220000),
      notes: (input.notes || '').trim().slice(0, 1000),
      published: input.published,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(
      actor,
      'CREATE_SERVICE_RECORD',
      'service_records',
      id,
      `Input layanan ${input.departmentCode} (${input.customerName} · ${input.villageShort})`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `service_records/${id}`);
  }
}

export async function updateFieldServiceRecord(
  actor: UserProfile,
  recordId: string,
  input: Omit<FieldServiceRecord, 'id' | 'createdBy' | 'dateLabel' | 'totalValueIdr'>
): Promise<void> {
  const serviceFee = Math.max(0, Math.round(Number(input.serviceFeeIdr) || 0));
  const partsCost = Math.max(0, Math.round(Number(input.partsCostIdr) || 0));
  const totalValue = serviceFee + partsCost;
  const studentsClean = input.students
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
  const dateIso = input.dateIso.trim().slice(0, 20) || new Date().toISOString().slice(0, 10);
  const dateLabel = formatIndonesianDateLabel(dateIso).slice(0, 40);

  try {
    await updateDoc(doc(db, 'service_records', recordId), {
      departmentCode: (input.departmentCode || 'TSM').trim().slice(0, 32),
      groupNumber: Math.max(1, Math.min(50, Math.round(Number(input.groupNumber) || 1))),
      groupLabel: (input.groupLabel || `Kelompok ${input.groupNumber || 1}`).trim().slice(0, 60),
      students: studentsClean,
      dateIso,
      dateLabel,
      customerName: input.customerName.trim().slice(0, 120),
      occupation: (input.occupation || 'Warga').trim().slice(0, 80),
      vehicleType: input.vehicleType.trim().slice(0, 120),
      plateNumber: input.plateNumber.trim().slice(0, 40),
      serviceSummary: input.serviceSummary.trim().slice(0, 240),
      address: input.address.trim().slice(0, 240),
      villageShort: input.villageShort.trim().slice(0, 120),
      latitude: Math.max(-90, Math.min(90, Number(input.latitude) || -7.696375)),
      longitude: Math.max(-180, Math.min(180, Number(input.longitude) || 111.517137)),
      checkpointCount: Math.max(0, Math.min(20, Math.round(Number(input.checkpointCount) || 0))),
      serviceFeeIdr: serviceFee,
      partsCostIdr: partsCost,
      totalValueIdr: totalValue,
      storyId: (input.storyId || '').trim().slice(0, 128),
      photoUrl: (input.photoUrl || '').trim().slice(0, 220000),
      notes: (input.notes || '').trim().slice(0, 1000),
      published: input.published,
      updatedAt: serverTimestamp(),
    });
    await logAudit(
      actor,
      'UPDATE_SERVICE_RECORD',
      'service_records',
      recordId,
      `Perbarui layanan ${input.departmentCode} (${input.customerName} · ${input.villageShort})`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `service_records/${recordId}`);
  }
}

export async function deleteFieldServiceRecord(actor: UserProfile, recordId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'service_records', recordId));
    await logAudit(
      actor,
      'DELETE_SERVICE_RECORD',
      'service_records',
      recordId,
      `Hapus data layanan ${recordId}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `service_records/${recordId}`);
  }
}

export async function seedRealTsmServiceRecords(
  actor: UserProfile,
  currentConfig: PortalConfig
): Promise<number> {
  const baseline = buildBaselineFieldServiceRecords();
  for (const rec of baseline) {
    await setDoc(doc(db, 'service_records', rec.id), {
      departmentCode: rec.departmentCode,
      groupNumber: rec.groupNumber,
      groupLabel: rec.groupLabel,
      students: rec.students,
      dateIso: rec.dateIso,
      dateLabel: rec.dateLabel,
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
      totalValueIdr: rec.totalValueIdr,
      storyId: rec.storyId,
      photoUrl: rec.photoUrl,
      notes: rec.notes,
      published: true,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await savePortalConfig(actor, {
    ...currentConfig,
    serviceRecordsSeeded: true,
  });

  await logAudit(
    actor,
    'SEED_SERVICE_RECORDS',
    'service_records',
    'batch_21_tsm',
    'Impor 21 data riil pelanggan MOVE TSM ke database live'
  );
  return baseline.length;
}

// ==================== CLIENT IMAGE COMPRESSION (MOBILE CAMERA / GALLERY) ====================

export function compressImageFile(file: File, maxWidth = 640, quality = 0.65): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// ==================== ADMIN EXPLICIT INITIAL SCHOOL DATA SEEDER ====================
// Guarded strictly by explicit admin button click (never runs on mount/empty snapshot)

export async function seedInitialSchoolData(actor: UserProfile): Promise<void> {
  // Remove obsolete placeholder department/category IDs if seeded from an earlier version
  const legacyMasterIds = [
    'mst_department_tkro',
    'mst_department_tbsm',
    'mst_department_titl',
    'mst_department_pplg',
    'mst_department_tjkt',
    'mst_department_akl',
    'mst_category_listrik',
    'mst_category_digital',
  ];
  for (const legacyId of legacyMasterIds) {
    try {
      await deleteDoc(doc(db, 'master_items', legacyId));
    } catch {
      // Ignore if document does not exist
    }
  }
  for (const legacyProgId of ['prog_terang_aman', 'prog_umkm_digital']) {
    try {
      await deleteDoc(doc(db, 'programs', legacyProgId));
    } catch {
      // Ignore if document does not exist
    }
  }

  const departments: Array<Omit<MasterItem, 'id' | 'createdBy'>> = [
    { entityType: 'department', code: 'TSM', name: 'Teknik Sepeda Motor', meta: 'Bengkel keliling, tune-up berkala & keselamatan berkendara warga', active: true },
    { entityType: 'department', code: 'TKJ', name: 'Teknik Komputer Jaringan', meta: 'Instalasi jaringan Wi-Fi desa, perawatan komputer & layanan IT', active: true },
    { entityType: 'department', code: 'AK', name: 'Akuntansi', meta: 'Pendampingan pembukuan kas, laporan keuangan UMKM & BUMDes', active: true },
    { entityType: 'department', code: 'PS', name: 'Perbankan Syariah', meta: 'Edukasi literasi keuangan syariah, tabungan & pengelolaan dana koperasi', active: true },
    { entityType: 'department', code: 'MP', name: 'Manajemen Perkantoran', meta: 'Digitalisasi arsip desa, tata persuratan & layanan administrasi publik', active: true },
    { entityType: 'academic_year', code: '2026-2027', name: 'Tahun Pelajaran 2026/2027', meta: 'Periode aktif kurikulum merdeka vokasi', active: true },
    { entityType: 'semester', code: 'GANJIL', name: 'Semester Ganjil', meta: 'Juli – Desember 2026', active: true },
    { entityType: 'category', code: 'SERVIS', name: 'Servis Sepeda Motor', meta: 'Layanan bengkel keliling masyarakat (TSM)', active: true },
    { entityType: 'category', code: 'JARINGAN', name: 'Jaringan & Komputer', meta: 'Instalasi Wi-Fi & perawatan PC sekolah/desa (TKJ)', active: true },
    { entityType: 'category', code: 'KEUANGAN', name: 'Akuntansi & Perbankan Syariah', meta: 'Pembukuan UMKM & literasi keuangan syariah (AK & PS)', active: true },
    { entityType: 'category', code: 'ARSIP', name: 'Administrasi & Arsip Desa', meta: 'Digitalisasi arsip & tata kelola kantor desa (MP)', active: true },
  ];

  for (const item of departments) {
    const id = `mst_${item.entityType}_${item.code.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
    await setDoc(doc(db, 'master_items', id), {
      ...item,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Clean up any legacy dummy documents that may exist from earlier seeding
  const legacyDeletes: Array<[string, string]> = [
    ...Array.from(LEGACY_DUMMY_PROJECT_IDS).map((id): [string, string] => ['projects', id]),
    ...Array.from(LEGACY_DUMMY_PROGRAM_IDS).map((id): [string, string] => ['programs', id]),
    ...Array.from(LEGACY_DUMMY_REQUEST_IDS).map((id): [string, string] => ['community_requests', id]),
    ...Array.from(LEGACY_DUMMY_CMS_IDS).map((id): [string, string] => ['cms_contents', id]),
  ];
  await Promise.all(
    legacyDeletes.map(([col, id]) => deleteDoc(doc(db, col, id)).catch(() => undefined))
  );

  // Only MOVE TSM is active this year; other 4 departments remain ready in master data for upcoming cycles
  const programs: Array<{ id: string } & Omit<MoveProgram, 'id' | 'createdBy'>> = [
    {
      id: 'prog_bengkel_desa',
      code: 'MOVE-TSM-2026',
      name: 'MOVE TSM — Service & Cuci Sepeda Motor Gratis Masyarakat',
      objective:
        'Memindahkan praktik perawatan sepeda motor siswa TSM SMKN 1 Geger langsung ke tengah masyarakat secara 100% gratis dengan standar 6 titik pengecekan.',
      targetAudience:
        'Warga Desa Bangunsari, Ketawang, Sukorejo, Banjarsari Kulon, Dagangan, Segulung, Purworejo, Bodag, dan Uteran (Kab. Madiun)',
      description:
        'Dilaksanakan oleh 3 kelompok (9 murid) bersama guru pembimbing TSM mencakup pemeriksaan CVT, filter udara, rem & ban, lampu kepala & sein, oli mesin & gardan, serta water coolant plus cuci unit.',
      picName: 'Guru Pembimbing TSM SMKN 1 Geger',
      departmentCode: 'TSM',
      period: 'Tahun Pelajaran 2026/2027',
      successIndicator:
        '21 unit sepeda motor warga terlayani 100% gratis (114 titik pengecekan, total nilai jasa + part Rp 3.599.700).',
      status: 'active',
    },
  ];

  for (const prog of programs) {
    const { id, ...rest } = prog;
    await setDoc(doc(db, 'programs', id), {
      ...rest,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const projects: Array<{ id: string } & Omit<MoveProject, 'id' | 'createdBy' | 'leaderUid' | 'memberUids'>> = [
    {
      id: 'proj_tsm_klp_1',
      projectNumber: 'MOVE-TSM-KLP-1',
      title: 'Service & Cuci Motor Gratis Kelompok 1 TSM (Bangunsari, Ketawang, Sukorejo)',
      category: 'Servis Sepeda Motor',
      programId: 'prog_bengkel_desa',
      departmentCode: 'TSM',
      className: 'XII TSM 1',
      academicYear: '2026/2027',
      semester: 'Ganjil',
      leaderName: 'Alwi Afdilah',
      supervisorUid: actor.uid,
      supervisorName: 'Guru Pembimbing TSM',
      partnerName: 'Warga Desa Bangunsari, Ketawang & Sukorejo',
      location: 'Desa Bangunsari & Ketawang (Dolopo), Sukorejo (Kebonsari)',
      startDate: '2026-09-11',
      endDate: '2026-09-18',
      problemStatement: 'Sepeda motor warga di Desa Bangunsari, Ketawang, dan Sukorejo memerlukan pemeriksaan berkala 5–6 titik (CVT, filter udara, rem/ban, lampu, oli mesin/gardan, dan water coolant).',
      proposedSolution: 'Kelompok 1 (Alwi Afdilah, Miqola Rendra P., Zakia Saputra) melaksanakan layanan service dan cuci sepeda motor 100% gratis langsung di 3 desa sesuai SOP.',
      targetOutput: '6 unit sepeda motor terlayani (32 titik pengecekan) dengan jasa Rp 240.000 dan part Rp 806.000 gratis.',
      successIndicator: '100% unit lolos 5–6 titik pengecekan dan diterima bersih oleh pemilik.',
      beneficiariesCount: 6,
      servicesCount: 6,
      productsCount: 0,
      studentsCount: 3,
      estimatedValueIdr: 1046000,
      satisfactionScore: 4.9,
      isSustainable: true,
      status: ProjectStatus.PUBLISHED,
      coverImage: '/src/assets/move-official/dokumentasi/move_71af8bc87aba8168761a3e36.jpg',
      investigationStatus: 'verified',
      actionStatus: 'verified',
      reflectionStatus: 'verified',
      demonstrationStatus: 'verified',
    },
    {
      id: 'proj_tsm_klp_2',
      projectNumber: 'MOVE-TSM-KLP-2',
      title: 'Service & Cuci Motor Gratis Kelompok 2 TSM (Banjarsari Kulon, Dagangan, Segulung)',
      category: 'Servis Sepeda Motor',
      programId: 'prog_bengkel_desa',
      departmentCode: 'TSM',
      className: 'XII TSM 1',
      academicYear: '2026/2027',
      semester: 'Ganjil',
      leaderName: 'Dimas Basith Yahya',
      supervisorUid: actor.uid,
      supervisorName: 'Guru Pembimbing TSM',
      partnerName: 'Warga Desa Banjarsari Kulon, Dagangan & Segulung',
      location: 'Kec. Dagangan (Banjarsari Kulon, Dagangan, Segulung), Kab. Madiun',
      startDate: '2026-09-14',
      endDate: '2026-09-14',
      problemStatement: 'Warga dan pelaku usaha di Kecamatan Dagangan membutuhkan perawatan rutin CVT, oli, pengereman, dan kelistrikan kendaraan operasional harian.',
      proposedSolution: 'Kelompok 2 (Dimas Basith Yahya, Septian Anugrah Ramadhan S., Lelipur Ageng Prayogo) membuka layanan service dan cuci sepeda motor gratis di 3 titik desa.',
      targetOutput: '8 unit sepeda motor terlayani (44 titik pengecekan) dengan jasa Rp 320.000 dan part Rp 1.047.500 gratis.',
      successIndicator: 'Seluruh 8 kendaraan selesai diservis sesuai SOP bengkel dan dicuci bersih.',
      beneficiariesCount: 8,
      servicesCount: 8,
      productsCount: 0,
      studentsCount: 3,
      estimatedValueIdr: 1367500,
      satisfactionScore: 4.9,
      isSustainable: true,
      status: ProjectStatus.PUBLISHED,
      coverImage: '/src/assets/move-official/dokumentasi/move_2e8a9a643206028591e16517.jpg',
      investigationStatus: 'verified',
      actionStatus: 'verified',
      reflectionStatus: 'verified',
      demonstrationStatus: 'verified',
    },
    {
      id: 'proj_tsm_klp_3',
      projectNumber: 'MOVE-TSM-KLP-3',
      title: 'Service & Cuci Motor Gratis Kelompok 3 TSM (Purworejo, Bodag, Uteran)',
      category: 'Servis Sepeda Motor',
      programId: 'prog_bengkel_desa',
      departmentCode: 'TSM',
      className: 'XII TSM 1',
      academicYear: '2026/2027',
      semester: 'Ganjil',
      leaderName: 'Fikri Achmad A',
      supervisorUid: actor.uid,
      supervisorName: 'Guru Pembimbing TSM',
      partnerName: 'Warga Desa Purworejo, Bodag & Uteran',
      location: 'Desa Purworejo & Uteran (Geger), Bodag (Kare), Kab. Madiun',
      startDate: '2026-09-21',
      endDate: '2026-09-21',
      problemStatement: 'Kendaraan warga di Kecamatan Geger dan Kare membutuhkan pengecekan menyeluruh CVT, rem, lampu, oli, dan sistem pendingin.',
      proposedSolution: 'Kelompok 3 (Fikri Achmad A, Ahmad Fahim Fauzi, Rizky Aditya Pratama) menjalankan layanan service dan cuci motor gratis ke 3 desa.',
      targetOutput: '7 unit sepeda motor terlayani (38 titik pengecekan) dengan jasa Rp 280.000 dan part Rp 906.200 gratis.',
      successIndicator: 'Seluruh 7 unit lolos uji jalan dan laporan kondisi motor disampaikan ke pelanggan.',
      beneficiariesCount: 7,
      servicesCount: 7,
      productsCount: 0,
      studentsCount: 3,
      estimatedValueIdr: 1186200,
      satisfactionScore: 4.9,
      isSustainable: true,
      status: ProjectStatus.PUBLISHED,
      coverImage: '/src/assets/move-official/dokumentasi/move_1fabdc153add9668cf5ac086.webp',
      investigationStatus: 'verified',
      actionStatus: 'verified',
      reflectionStatus: 'verified',
      demonstrationStatus: 'verified',
    },
  ];

  for (const p of projects) {
    const { id, ...rest } = p;
    await setDoc(doc(db, 'projects', id), {
      ...rest,
      leaderUid: actor.uid,
      memberUids: [actor.uid],
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Seed real 3-student rosters for the 3 MOVE TSM Kelompok projects
  const realTsmRosters: Array<{
    projectId: string;
    members: Array<{ id: string; name: string; nis: string; roleInTeam: string; contrib: string }>;
  }> = [
    {
      projectId: 'proj_tsm_klp_1',
      members: [
        { id: 'mem_alwi', name: 'Alwi Afdilah', nis: '2410901', roleInTeam: 'Ketua Kelompok 1 & Mekanik CVT', contrib: 'Service & cuci 6 motor warga Bangunsari, Ketawang, Sukorejo (total nilai Rp 1.046.000).' },
        { id: 'mem_miqola', name: 'Miqola Rendra P.', nis: '2410902', roleInTeam: 'Mekanik Oli & Kelistrikan', contrib: 'Pengecekan oli mesin/gardan, lampu kepala/sein, dan pencatatan titik cek.' },
        { id: 'mem_zakia', name: 'Zakia Saputra', nis: '2410903', roleInTeam: 'Quality Control & Rem/Ban', contrib: 'Pengecekan sistem pengereman, filter udara, water coolant, dan cuci unit.' },
      ],
    },
    {
      projectId: 'proj_tsm_klp_2',
      members: [
        { id: 'mem_dimas_basith', name: 'Dimas Basith Yahya', nis: '2410904', roleInTeam: 'Ketua Kelompok 2 & Mekanik Utama', contrib: 'Koordinasi 8 unit layanan di Banjarsari Kulon, Dagangan, Segulung (total nilai Rp 1.367.500).' },
        { id: 'mem_septian', name: 'Septian Anugrah Ramadhan S.', nis: '2410905', roleInTeam: 'Mekanik CVT & Pengereman', contrib: 'Pembersihan CVT, pengecekan kanvas rem dan tekanan ban 8 unit motor.' },
        { id: 'mem_lelipur', name: 'Lelipur Ageng Prayogo', nis: '2410906', roleInTeam: 'Mekanik Oli, Coolant & Dokumentasi', contrib: 'Penggantian oli, cek water coolant, pencatatan part, dan cuci kendaraan.' },
      ],
    },
    {
      projectId: 'proj_tsm_klp_3',
      members: [
        { id: 'mem_fikri', name: 'Fikri Achmad A', nis: '2410907', roleInTeam: 'Ketua Kelompok 3 & Mekanik Utama', contrib: 'Koordinasi 7 unit layanan di Purworejo, Bodag, Uteran (total nilai Rp 1.186.200).' },
        { id: 'mem_fahim', name: 'Ahmad Fahim Fauzi', nis: '2410908', roleInTeam: 'Mekanik CVT & Filter Udara', contrib: 'Pengecekan CVT, filter udara, dan penyampaian hasil cek kepada pemilik motor.' },
        { id: 'mem_rizky', name: 'Rizky Aditya Pratama', nis: '2410909', roleInTeam: 'Mekanik Rem, Lampu & Cuci Unit', contrib: 'Pemeriksaan pengereman, lampu kepala/sein, oli, dan pencucian motor.' },
      ],
    },
  ];

  for (const roster of realTsmRosters) {
    for (const m of roster.members) {
      await setDoc(doc(db, 'projects', roster.projectId, 'members', m.id), {
        projectId: roster.projectId,
        uid: m.id === 'mem_alwi' ? actor.uid : `stu_${m.id}`,
        name: m.name,
        nis: m.nis,
        className: 'XII TSM 1',
        roleInTeam: m.roleInTeam,
        contributionSummary: m.contrib,
        addedBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }
  }

  await setDoc(doc(db, 'projects', 'proj_tsm_klp_1', 'phase_records', 'phase_investigation'), {
    projectId: 'proj_tsm_klp_1',
    phase: MovePhase.INVESTIGATION,
    summary: 'Pemetaan kebutuhan servis motor warga di Desa Bangunsari, Ketawang, dan Sukorejo untuk 6 unit awal.',
    details: 'Kelompok 1 mencatat jenis motor (Honda Vario 160, Vario 125, 3 Honda Scoopy, Honda Beat), keluhan awal, serta kebutuhan suku cadang dasar.',
    findings: 'Motor berpendingin cairan (Vario 160 & 125) memerlukan 6 titik cek termasuk water coolant; motor pendingin udara (Scoopy & Beat) memerlukan 5 titik cek.',
    evidenceNote: 'Daftar pelanggan, koordinat GPS 3 desa, dan checklist 6 titik pengecekan.',
    photoPreview: '/src/assets/move-official/dokumentasi/move_71af8bc87aba8168761a3e36.jpg',
    photoTag: MovePhase.INVESTIGATION,
    status: 'verified',
    teacherFeedback: 'Analisis teknis 5–6 titik cek sudah akurat dan sesuai SOP TSM.',
    verifiedBy: 'Guru Pembimbing TSM',
    authorUid: actor.uid,
    authorName: 'Alwi Afdilah',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'projects', 'proj_tsm_klp_1', 'phase_records', 'phase_action'), {
    projectId: 'proj_tsm_klp_1',
    phase: MovePhase.ACTION,
    summary: 'Pelaksanaan service & cuci 6 sepeda motor gratis di Bangunsari (11 Sep), Ketawang & Sukorejo (18 Sep 2026).',
    details: 'Menangani 6 pelanggan (Yuliati, Guston Piyoto, Miqola, Rohaini, Aldi, Nico Auril) mencakup 32 titik pengecekan teknis dengan nilai jasa Rp 240.000 dan part Rp 806.000 gratis.',
    findings: 'Seluruh unit selesai diservis sesuai SOP bengkel dan dicuci bersih sebelum diserahkan kembali.',
    evidenceNote: '6 data pelanggan terverifikasi, koordinat GPS lapangan, dan dokumentasi foto.',
    photoPreview: '/src/assets/move-official/dokumentasi/move_fb73294287514d2120899b74.jpg',
    photoTag: MovePhase.ACTION,
    status: 'verified',
    teacherFeedback: 'Pelaksanaan disiplin, penggunaan APD lengkap, dan komunikasi ke pelanggan sangat baik.',
    verifiedBy: 'Guru Pembimbing TSM',
    authorUid: actor.uid,
    authorName: 'Alwi Afdilah',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'projects', 'proj_tsm_klp_1', 'journals', 'jrn_bangunsari_01'), {
    projectId: 'proj_tsm_klp_1',
    date: '2026-09-11',
    activityTitle: 'Service & Cuci Gratis Desa Bangunsari (Yuliati & Guston Piyoto)',
    location: 'Desa Bangunsari Kec. Dolopo Kab. Madiun',
    participantsText: 'Alwi Afdilah, Miqola Rendra P., Zakia Saputra',
    result: '2 unit Honda Vario (160 & 125) selesai 6 titik pengecekan (Jasa Rp 80.000 + Part Rp 499.300 = Rp 579.300 gratis).',
    obstacles: 'Pengerjaan di ruang terbuka di hadapan warga menuntut ketelitian tinggi.',
    solution: 'Pembagian tugas jelas antar 3 siswa (CVT/Filter, Oli/Lampu, Rem/Coolant/Cuci).',
    followUp: 'Lanjut layanan ke Desa Ketawang dan Sukorejo pada 18 September 2026.',
    docCategory: 'Pelaksanaan Action',
    docCaption: 'Kelompok 1 TSM melaksanakan service 6 titik pengecekan di Desa Bangunsari.',
    photoPreview: '/src/assets/move-official/dokumentasi/move_71af8bc87aba8168761a3e36.jpg',
    privacy: 'public_approved',
    verificationStatus: 'approved',
    teacherFeedback: 'Dokumentasi jelas dan alur kerja kelompok sangat rapi.',
    authorUid: actor.uid,
    authorName: 'Alwi Afdilah',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'projects', 'proj_tsm_klp_1', 'assessments', `ass_${actor.uid}`), {
    projectId: 'proj_tsm_klp_1',
    projectTitle: 'Service & Cuci Motor Gratis Kelompok 1 TSM (Bangunsari, Ketawang, Sukorejo)',
    departmentCode: 'TSM',
    studentUid: actor.uid,
    studentName: actor.displayName,
    nis: '2410901',
    assessorUid: actor.uid,
    assessorName: 'Guru Pembimbing TSM',
    hardTechnical: 4,
    hardTools: 4,
    hardQuality: 4,
    hardProblemSolving: 3,
    softCommunication: 4,
    softTeamwork: 4,
    softDiscipline: 4,
    softResponsibility: 4,
    softCreativity: 3,
    softInitiative: 4,
    softEthics: 4,
    refReflection: 4,
    refSelfEval: 3,
    refComprehension: 4,
    refImprovement: 4,
    hardAvg: 3.75,
    softAvg: 3.86,
    reflectiveAvg: 3.75,
    finalScore: 3.79,
    predicate: 'Sangat Berkembang',
    notes: 'Menguasai 6 titik pengecekan standar MOVE TSM dengan sikap profesional dan ramah di tengah masyarakat.',
    certificateCode: 'CERT-MOVE-TSM-2026-KLP1',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await logAudit(
    actor,
    'SEED_REAL_TSM_DATA',
    'system',
    'move_tsm_2026',
    'Sinkronisasi data riil MOVE TSM (3 kelompok, 9 murid, 9 desa, 21 motor, nilai Rp 3.599.700) berhasil'
  );
}

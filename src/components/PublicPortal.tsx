import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  ExternalLink,
  GraduationCap,
  Handshake,
  MapPin,
  Menu,
  Presentation,
  Search,
  Send,
  User,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  OFFICIAL_MOVE_ASSETS,
  OFFICIAL_MOVE_STORIES,
  TSM_INSPECTION_CHECKPOINTS,
  type OfficialMoveStory,
} from '../data/officialMoveFront';
import {
  buildBaselineFieldServiceRecords,
  parsePartnerSchools,
  parsePortalStages,
} from '../data/portalDefaults';
import { createPublicCommunityRequest } from '../lib/moveService';
import {
  DEPARTMENT_ESTIMATED_RATE_IDR,
  SMKN1_GEGER_DEPARTMENTS,
  formatRupiah,
  getDepartmentPreset,
  type CmsContent,
  type CommunityRequest,
  type FieldServiceRecord,
  type MoveProgram,
  type MoveProject,
  type PortalConfig,
  type Smkn1DepartmentCode,
  type UserProfile,
} from '../types/move';
import { MoveImage } from './MoveImage';
import { MoveLocationsMap } from './MoveLocationsMap';
import { LocationMapPicker } from './LocationMapPicker';

interface PublicPortalProps {
  projects: MoveProject[];
  programs: MoveProgram[];
  cmsContents: CmsContent[];
  testimonials: CommunityRequest[];
  portalConfig: PortalConfig;
  serviceRecords: FieldServiceRecord[];
  loading: boolean;
  isAuthenticated: boolean;
  currentUserProfile: UserProfile | null;
  onEnterApp: () => void;
  onSignIn: () => void;
  onNotify?: (msg: string) => void;
}

interface ServiceLocationItem {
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

const STORIES_PER_PAGE = 6;

const STAGE_ICONS = [Search, Wrench, ClipboardCheck, Presentation] as const;

function toSafeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function formatStoryDate(iso?: string): string {
  if (!iso) return 'Terverifikasi MOVE';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function parseDescriptionBlocks(raw: string): Array<{ type: 'heading' | 'bullet' | 'text'; content: string }> {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((line) => {
    const cleanedHeading = line.replace(/^\*+\s*/, '');
    if (
      line.startsWith('*') ||
      /^(Alat|Bahan|Langkah Kerja|Manfaat|Tantangan dan Solusi|Ringkasan|Solusi)\s*:/i.test(cleanedHeading)
    ) {
      return { type: 'heading', content: cleanedHeading.replace(/:$/, '') };
    }
    if (line.startsWith('-')) {
      return { type: 'bullet', content: line.replace(/^-+\s*/, '') };
    }
    return { type: 'text', content: line };
  });
}

export function PublicPortal({
  projects,
  programs,
  cmsContents,
  testimonials,
  portalConfig,
  serviceRecords,
  loading,
  isAuthenticated,
  currentUserProfile,
  onEnterApp,
  onSignIn,
  onNotify,
}: PublicPortalProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedStageIndex, setSelectedStageIndex] = useState(0);
  const [locationDeptFilter, setLocationDeptFilter] = useState<string>('ALL');
  const [recapGroupFilter, setRecapGroupFilter] = useState<string>('ALL');
  const [showRealTsmRecap, setShowRealTsmRecap] = useState(false);
  const [selectedStory, setSelectedStory] = useState<OfficialMoveStory | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const moveStages = useMemo(
    () =>
      parsePortalStages(portalConfig).map((st, idx) => ({
        ...st,
        icon: STAGE_ICONS[idx] || Wrench,
      })),
    [portalConfig]
  );

  const partnerSchools = useMemo(() => parsePartnerSchools(portalConfig), [portalConfig]);

  const activeDepts = useMemo(
    () => (portalConfig.activeDepartments.length > 0 ? portalConfig.activeDepartments : ['TSM']),
    [portalConfig.activeDepartments]
  );

  const hubMapConfig = useMemo(
    () => ({
      name: portalConfig.hubName,
      shortLabel: portalConfig.hubShortLabel,
      badgeLabel: portalConfig.hubBadgeLabel,
      address: portalConfig.hubAddress,
      lat: portalConfig.hubLat,
      lng: portalConfig.hubLng,
    }),
    [portalConfig]
  );

  // Public Customer Service Request Form state
  const [reqPartnerName, setReqPartnerName] = useState('');
  const [reqOrgType, setReqOrgType] = useState('Warga / Perorangan');
  const [reqDeptCode, setReqDeptCode] = useState<Smkn1DepartmentCode>('TSM');
  const [reqServiceCategory, setReqServiceCategory] = useState<string>(
    SMKN1_GEGER_DEPARTMENTS[0].serviceCategories[0]
  );
  const [reqLocation, setReqLocation] = useState('');
  const [reqLat, setReqLat] = useState<number | null>(null);
  const [reqLng, setReqLng] = useState<number | null>(null);
  const [reqUrgency, setReqUrgency] = useState<'normal' | 'prioritas'>('normal');
  const [reqDescription, setReqDescription] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<{
    id: string;
    departmentName: string;
    serviceCategory: string;
    partnerName: string;
    location: string;
    latitude: number | null;
    longitude: number | null;
  } | null>(null);
  const [activeNavSection, setActiveNavSection] = useState<string>('beranda');

  const selectedReqDept = getDepartmentPreset(reqDeptCode);

  const handleSelectRequestDept = (code: Smkn1DepartmentCode) => {
    setReqDeptCode(code);
    const preset = getDepartmentPreset(code);
    setReqServiceCategory(preset.serviceCategories[0]);
  };

  const handleSubmitPublicRequest = async (e: FormEvent) => {
    e.preventDefault();
    setRequestError(null);

    if (!reqPartnerName.trim() || !reqLocation.trim() || !reqDescription.trim()) {
      setRequestError('Mohon lengkapi nama pemohon, lokasi layanan, dan rincian kebutuhan.');
      return;
    }

    setSubmittingRequest(true);
    try {
      const ticketId = await createPublicCommunityRequest(currentUserProfile, {
        partnerName: reqPartnerName.trim(),
        organizationType: reqOrgType,
        departmentCode: reqDeptCode,
        serviceCategory: reqServiceCategory,
        location: reqLocation.trim(),
        latitude: reqLat,
        longitude: reqLng,
        description: reqDescription.trim(),
        urgency: reqUrgency,
      });

      setSubmittedTicket({
        id: ticketId,
        departmentName: selectedReqDept.name,
        serviceCategory: reqServiceCategory,
        partnerName: reqPartnerName.trim(),
        location: reqLocation.trim(),
        latitude: reqLat,
        longitude: reqLng,
      });
      setReqPartnerName('');
      setReqLocation('');
      setReqLat(null);
      setReqLng(null);
      setReqDescription('');
      onNotify?.(
        reqLat !== null && reqLng !== null
          ? 'Pengajuan layanan gratis & titik peta lokasi berhasil dikirim ke tim SMKN 1 Geger.'
          : 'Pengajuan layanan gratis MOVE berhasil dikirim ke tim SMKN 1 Geger.'
      );
    } catch (err) {
      console.error('Public service request failed:', err);
      setRequestError(
        'Pengajuan belum dapat tersimpan saat ini. Silakan periksa koneksi internet dan coba lagi.'
      );
    } finally {
      setSubmittingRequest(false);
    }
  };

  // Effective published service records: 100% live Firestore once seeded, or baseline 21 TSM + live additions before seed
  const effectiveServiceRecords = useMemo<FieldServiceRecord[]>(() => {
    const publishedLive = serviceRecords.filter((r) => r.published);
    if (portalConfig.serviceRecordsSeeded) {
      return [...publishedLive].sort((a, b) => (b.dateIso || '').localeCompare(a.dateIso || ''));
    }
    const baseline = buildBaselineFieldServiceRecords();
    const liveIds = new Set(publishedLive.map((r) => r.id));
    return [...publishedLive, ...baseline.filter((b) => !liveIds.has(b.id))].sort((a, b) =>
      (b.dateIso || '').localeCompare(a.dateIso || '')
    );
  }, [portalConfig.serviceRecordsSeeded, serviceRecords]);

  // Merge verified/published Firestore projects cleanly (avoiding double-count of seeded real TSM group projects)
  const verifiedFirestoreProjects = useMemo(
    () =>
      projects.filter(
        (p) =>
          (p.status === 'verified' || p.status === 'published') &&
          !p.projectNumber.startsWith('MOVE-TSM-KLP-')
      ),
    [projects]
  );

  // Build grouped village locations & rich stories dynamically from effectiveServiceRecords
  const { recordLocations, recordStories, recordsByStoryId } = useMemo(() => {
    const officialById = new Map(OFFICIAL_MOVE_STORIES.map((s) => [s.id, s]));
    const clusterMap = new Map<string, FieldServiceRecord[]>();

    for (const rec of effectiveServiceRecords) {
      const clusterKey = `${rec.departmentCode}::${rec.villageShort.trim().toLowerCase()}`;
      const list = clusterMap.get(clusterKey) || [];
      list.push(rec);
      clusterMap.set(clusterKey, list);
    }

    const locationsOut: ServiceLocationItem[] = [];
    const storiesOut: OfficialMoveStory[] = [];
    const byStory: Record<string, FieldServiceRecord[]> = {};

    for (const [clusterKey, recs] of clusterMap.entries()) {
      const first = recs[0];
      const matchedOfficialId = recs.find((r) => r.storyId && officialById.has(r.storyId))?.storyId;
      const officialStory = matchedOfficialId ? officialById.get(matchedOfficialId) : undefined;
      const storyId = officialStory?.id || `live-${clusterKey.replace(/[^a-z0-9]+/gi, '-')}`;
      byStory[storyId] = recs;

      const dept = getDepartmentPreset(first.departmentCode);
      const uniqueStudents = Array.from(
        new Set(recs.flatMap((r) => r.students).map((s) => s.trim()).filter(Boolean))
      );
      const uniqueCustomers = recs.map((r) => r.customerName).filter(Boolean);
      const uniqueVehicles = Array.from(new Set(recs.map((r) => r.vehicleType).filter(Boolean)));
      const serviceFeeIdr = recs.reduce((s, r) => s + (r.serviceFeeIdr || 0), 0);
      const partsCostIdr = recs.reduce((s, r) => s + (r.partsCostIdr || 0), 0);
      const totalValueIdr = recs.reduce((s, r) => s + (r.totalValueIdr || 0), 0);
      const uploadedPhotos = Array.from(new Set(recs.map((r) => r.photoUrl).filter(Boolean)));

      const photos = officialStory
        ? Array.from(new Set([...uploadedPhotos, ...officialStory.foto]))
        : uploadedPhotos.length > 0
        ? uploadedPhotos
        : [OFFICIAL_MOVE_ASSETS.hero];

      const storyObj: OfficialMoveStory = officialStory
        ? {
            ...officialStory,
            tanggalLabel: first.dateLabel || officialStory.tanggalLabel,
            lokasi: first.address || officialStory.lokasi,
            pelanggan: uniqueCustomers.join(', ') || officialStory.pelanggan,
            kendaraan: uniqueVehicles.slice(0, 3).join(', ') || officialStory.kendaraan,
            latitude: first.latitude ?? officialStory.latitude,
            longitude: first.longitude ?? officialStory.longitude,
            fotoUtama: photos[0] || officialStory.fotoUtama,
            foto: photos,
            siswa:
              uniqueStudents.length > 0
                ? uniqueStudents.map((nama) => {
                    const existing = officialStory.siswa.find(
                      (s) => s.nama.toLowerCase() === nama.toLowerCase()
                    );
                    return existing || { nama };
                  })
                : officialStory.siswa,
          }
        : {
            id: storyId,
            judul: `${first.serviceSummary} — ${first.villageShort}`,
            tanggalLabel: first.dateLabel,
            lokasi: first.address || first.villageShort,
            pelanggan: uniqueCustomers.join(', '),
            kendaraan: uniqueVehicles.slice(0, 3).join(', ') || `${first.departmentCode}`,
            layanan: first.serviceSummary,
            deskripsi: [
              `* Ringkasan Layanan :\n-${first.serviceSummary} oleh ${first.groupLabel} (${first.departmentCode}) di ${first.address || first.villageShort}.`,
              first.notes && first.notes !== first.serviceSummary ? `* Catatan Lapangan :\n-${first.notes}` : '',
              `* Nilai Manfaat Gratis :\n-Melayani ${recs.length} pelanggan (${uniqueCustomers.join(', ')}) secara 100% gratis dengan nilai jasa ${formatRupiah(serviceFeeIdr)} + part ${formatRupiah(partsCostIdr)} = ${formatRupiah(totalValueIdr)}.`,
            ]
              .filter(Boolean)
              .join('\n'),
            latitude: first.latitude,
            longitude: first.longitude,
            fotoUtama: photos[0],
            foto: photos,
            siswa: uniqueStudents.map((nama) => ({ nama })),
            source: 'firestore',
            departmentCode: first.departmentCode,
            groupNumber: first.groupNumber,
          };

      storiesOut.push(storyObj);
      locationsOut.push({
        id: `loc-${storyId}`,
        storyId,
        location: first.address || first.villageShort,
        partnerName: uniqueCustomers.join(', '),
        departmentCode: first.departmentCode,
        departmentName: dept.name,
        groupLabel: first.groupLabel || `Kelompok ${first.groupNumber}`,
        teamMembersLabel: uniqueStudents.join(', '),
        serviceLabel: `${first.serviceSummary}${uniqueVehicles.length > 0 ? ` (${uniqueVehicles.slice(0, 3).join(', ')})` : ''}`,
        dateLabel: first.dateLabel,
        studentsCount: Math.max(1, uniqueStudents.length),
        supervisorName: `Guru Pembimbing ${first.departmentCode}`,
        beneficiariesCount: recs.length,
        serviceFeeIdr,
        partsCostIdr,
        estimatedValueIdr: totalValueIdr,
        latitude: first.latitude,
        longitude: first.longitude,
        storyRef: storyObj,
      });
    }

    return { recordLocations: locationsOut, recordStories: storiesOut, recordsByStoryId: byStory };
  }, [effectiveServiceRecords]);

  const allStories = useMemo<OfficialMoveStory[]>(() => {
    const mappedFirestore: OfficialMoveStory[] = verifiedFirestoreProjects.map((p) => {
      const photos = p.coverImage ? [p.coverImage] : [OFFICIAL_MOVE_ASSETS.hero];
      const studentNames = [
        { nama: p.leaderName || 'Tim Siswa MOVE' },
        ...(p.supervisorName ? [{ nama: `Pembimbing: ${p.supervisorName}` }] : []),
      ];

      const estimatedVal =
        p.estimatedValueIdr && p.estimatedValueIdr > 0
          ? p.estimatedValueIdr
          : Math.max(1, p.servicesCount || p.beneficiariesCount || 1) *
            (DEPARTMENT_ESTIMATED_RATE_IDR[p.departmentCode] || 150000);

      const detailLines = [
        p.problemStatement ? `* Permasalahan :\n-${p.problemStatement}` : '',
        p.proposedSolution ? `* Solusi & Langkah Kerja :\n-${p.proposedSolution}` : '',
        `* Manfaat & Nilai Layanan Gratis :\n-Melayani ${p.beneficiariesCount || 1} penerima manfaat oleh ${p.studentsCount || Math.max(2, p.memberUids.length || 3)} murid bersama 1 guru pembimbing di ${p.location || p.partnerName}.\n-Layanan 100% gratis (estimasi nilai setara berbayar: ${formatRupiah(estimatedVal)}).`,
      ]
        .filter(Boolean)
        .join('\n');

      return {
        id: `fs-${p.id}`,
        judul: p.title,
        tanggalLabel: formatStoryDate(p.endDate || p.startDate),
        lokasi: p.location || p.partnerName || 'Kab. Madiun',
        pelanggan: p.partnerName || 'Masyarakat',
        kendaraan: `${p.departmentCode} · ${p.className}`,
        layanan: p.category || p.projectNumber || 'Layanan Vokasi',
        deskripsi: detailLines || p.proposedSolution,
        latitude: typeof p.latitude === 'number' && Number.isFinite(p.latitude) ? p.latitude : null,
        longitude: typeof p.longitude === 'number' && Number.isFinite(p.longitude) ? p.longitude : null,
        fotoUtama: photos[0],
        foto: photos,
        siswa: studentNames,
        source: 'firestore',
        departmentCode: p.departmentCode,
      };
    });

    return [...recordStories, ...mappedFirestore];
  }, [recordStories, verifiedFirestoreProjects]);

  const serviceLocations = useMemo<ServiceLocationItem[]>(() => {
    const storyById = new Map(allStories.map((s) => [s.id, s]));

    const firestoreLocations: ServiceLocationItem[] = verifiedFirestoreProjects.map((p) => {
      const dept = getDepartmentPreset(p.departmentCode);
      const studentsCount =
        p.studentsCount && p.studentsCount >= 1
          ? p.studentsCount
          : Math.min(5, Math.max(2, p.memberUids.length || 3));
      const estimatedValueIdr =
        p.estimatedValueIdr && p.estimatedValueIdr > 0
          ? p.estimatedValueIdr
          : Math.max(1, p.servicesCount || p.beneficiariesCount || 1) *
            (DEPARTMENT_ESTIMATED_RATE_IDR[p.departmentCode] || 150000);
      const storyId = `fs-${p.id}`;

      return {
        id: `loc-${storyId}`,
        storyId,
        location: p.location || p.partnerName || 'Kab. Madiun',
        partnerName: p.partnerName || 'Masyarakat',
        departmentCode: p.departmentCode,
        departmentName: dept.name,
        serviceLabel: p.category || p.title,
        dateLabel: formatStoryDate(p.endDate || p.startDate),
        studentsCount,
        supervisorName: p.supervisorName || 'Guru Pembimbing SMKN 1 Geger',
        beneficiariesCount: Math.max(1, p.beneficiariesCount || 1),
        estimatedValueIdr,
        latitude: typeof p.latitude === 'number' && Number.isFinite(p.latitude) ? p.latitude : null,
        longitude: typeof p.longitude === 'number' && Number.isFinite(p.longitude) ? p.longitude : null,
        storyRef: storyById.get(storyId) || allStories[0],
      };
    });

    return [...recordLocations, ...firestoreLocations];
  }, [recordLocations, verifiedFirestoreProjects, allStories]);

  const filteredLocations = useMemo(() => {
    if (locationDeptFilter === 'ALL') return serviceLocations;
    return serviceLocations.filter((loc) => loc.departmentCode === locationDeptFilter);
  }, [serviceLocations, locationDeptFilter]);

  // Dynamic group summaries for the collapsible Recap panel
  const dynamicRecapGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        departmentCode: string;
        groupNumber: number;
        groupLabel: string;
        students: string[];
        villages: string[];
        dates: string[];
        customersCount: number;
        totalValueIdr: number;
      }
    >();

    for (const r of effectiveServiceRecords) {
      const key = `${r.departmentCode}-K${r.groupNumber}`;
      const cur = map.get(key) || {
        key,
        departmentCode: r.departmentCode,
        groupNumber: r.groupNumber,
        groupLabel:
          r.departmentCode === 'TSM' ? r.groupLabel : `${r.departmentCode} · ${r.groupLabel}`,
        students: [],
        villages: [],
        dates: [],
        customersCount: 0,
        totalValueIdr: 0,
      };
      cur.customersCount += 1;
      cur.totalValueIdr += r.totalValueIdr || 0;
      for (const s of r.students) {
        if (s && !cur.students.includes(s)) cur.students.push(s);
      }
      if (r.villageShort && !cur.villages.includes(r.villageShort)) {
        cur.villages.push(r.villageShort);
      }
      if (r.dateLabel && !cur.dates.includes(r.dateLabel)) {
        cur.dates.push(r.dateLabel);
      }
      map.set(key, cur);
    }

    return Array.from(map.values()).sort((a, b) =>
      a.departmentCode === b.departmentCode
        ? a.groupNumber - b.groupNumber
        : a.departmentCode.localeCompare(b.departmentCode)
    );
  }, [effectiveServiceRecords]);

  const filteredRecapRecords = useMemo(() => {
    if (recapGroupFilter === 'ALL') return effectiveServiceRecords;
    return effectiveServiceRecords.filter(
      (r) => `${r.departmentCode}-K${r.groupNumber}` === recapGroupFilter
    );
  }, [effectiveServiceRecords, recapGroupFilter]);

  const filteredRecapTotals = useMemo(
    () => ({
      count: filteredRecapRecords.length,
      checkpoints: filteredRecapRecords.reduce((s, r) => s + (r.checkpointCount || 0), 0),
      serviceFee: filteredRecapRecords.reduce((s, r) => s + (r.serviceFeeIdr || 0), 0),
      partsCost: filteredRecapRecords.reduce((s, r) => s + (r.partsCostIdr || 0), 0),
      totalValue: filteredRecapRecords.reduce((s, r) => s + (r.totalValueIdr || 0), 0),
    }),
    [filteredRecapRecords]
  );

  // Live Statistik Dampak Terverifikasi
  const impactStats = useMemo(() => {
    const uniqueLocations = new Set<string>();
    for (const loc of serviceLocations) {
      uniqueLocations.add(loc.location.trim().toLowerCase());
    }

    const uniqueRecordStudents = new Set(
      effectiveServiceRecords.flatMap((r) => r.students).map((s) => s.trim().toLowerCase()).filter(Boolean)
    );
    const extraStudents = verifiedFirestoreProjects.reduce(
      (sum, p) =>
        sum +
        (p.studentsCount && p.studentsCount >= 1
          ? p.studentsCount
          : Math.min(5, Math.max(2, p.memberUids.length || 3))),
      0
    );

    const recordServiceFeeIdr = effectiveServiceRecords.reduce(
      (sum, r) => sum + (r.serviceFeeIdr || 0),
      0
    );
    const recordPartsCostIdr = effectiveServiceRecords.reduce(
      (sum, r) => sum + (r.partsCostIdr || 0),
      0
    );
    const recordTotalValueIdr = effectiveServiceRecords.reduce(
      (sum, r) => sum + (r.totalValueIdr || 0),
      0
    );
    const recordCheckpoints = effectiveServiceRecords.reduce(
      (sum, r) => sum + (r.checkpointCount || 0),
      0
    );

    const totalStudents = uniqueRecordStudents.size + extraStudents;
    const totalBeneficiaries =
      effectiveServiceRecords.length +
      verifiedFirestoreProjects.reduce((sum, p) => sum + (p.beneficiariesCount || 0), 0);
    const totalEstimatedValueIdr =
      recordTotalValueIdr +
      verifiedFirestoreProjects.reduce((sum, p) => {
        const val =
          p.estimatedValueIdr && p.estimatedValueIdr > 0
            ? p.estimatedValueIdr
            : Math.max(1, p.servicesCount || p.beneficiariesCount || 1) *
              (DEPARTMENT_ESTIMATED_RATE_IDR[p.departmentCode] || 150000);
        return sum + val;
      }, 0);

    return {
      verifiedCount: recordLocations.length + verifiedFirestoreProjects.length,
      groupsCount: dynamicRecapGroups.length,
      totalStudents,
      totalLocations: uniqueLocations.size,
      totalBeneficiaries,
      totalEstimatedValueIdr,
      tsmServiceFeeIdr: recordServiceFeeIdr,
      tsmPartsCostIdr: recordPartsCostIdr,
      tsmCheckpoints: recordCheckpoints,
      activePrograms: Math.max(programs.length, 1),
    };
  }, [
    effectiveServiceRecords,
    verifiedFirestoreProjects,
    serviceLocations,
    recordLocations.length,
    dynamicRecapGroups.length,
    programs.length,
  ]);

  const totalPages = Math.max(1, Math.ceil(allStories.length / STORIES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStories = useMemo(() => {
    const start = (safePage - 1) * STORIES_PER_PAGE;
    return allStories.slice(start, start + STORIES_PER_PAGE);
  }, [allStories, safePage]);

  // Back-to-top + active section scroll-spy listener
  useEffect(() => {
    const sectionIds = ['tentang', 'tahapan', 'lokasi', 'kegiatan', 'ajukan-layanan', 'terdekat'];
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 450);
      const scrollMarker = window.scrollY + 160;
      let current = 'beranda';
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollMarker) {
          current = id;
        }
      }
      setActiveNavSection(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Modal Escape key + body scroll lock
  useEffect(() => {
    if (!selectedStory) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedStory(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedStory]);

  const openStoryModal = (story: OfficialMoveStory) => {
    setSelectedStory(story);
    setActivePhotoIndex(0);
  };

  const handlePageChange = (page: number) => {
    const bounded = Math.max(1, Math.min(totalPages, page));
    setCurrentPage(bounded);
    const section = document.getElementById('kegiatan');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const modalPhotos = selectedStory
    ? selectedStory.foto.length > 0
      ? selectedStory.foto
      : [selectedStory.fotoUtama]
    : [];
  const activeModalPhoto = modalPhotos[activePhotoIndex] || selectedStory?.fotoUtama || OFFICIAL_MOVE_ASSETS.hero;
  const parsedDescription = selectedStory ? parseDescriptionBlocks(selectedStory.deskripsi) : [];

  return (
    <div className="min-h-screen move-pearl-canvas text-[#1A1033]">
      {/* High-Visibility Royal Purple Sticky Navigation (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-40 bg-[#220E47]/95 backdrop-blur-md shadow-[0_12px_32px_-12px_rgba(24,10,51,0.58)]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-6 h-[76px] flex items-center justify-between gap-8">
          {/* Zone 1: Official MOVE Brand Logo on Crisp Ivory Crest Plate */}
          <a
            href="#beranda"
            className="inline-flex items-center shrink-0 rounded-xl bg-white/95 px-3 py-1.5 shadow-xs ring-1 ring-white/40 hover:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
            aria-label="MOVE — Melayani Komunitas Via Edukasi SMKN 1 Geger"
          >
            <MoveImage
              src={OFFICIAL_MOVE_ASSETS.logo}
              alt="MOVE SMKN 1 Geger"
              className="h-8 sm:h-9 w-auto object-contain"
              fallbackLabel="MOVE"
            />
          </a>

          {/* Zone 2: Clear High-Contrast Desktop Navigation Links with Active Scroll Indicator */}
          <nav
            aria-label="Navigasi utama MOVE"
            className="hidden md:flex items-center gap-1.5 text-[14.5px] font-semibold"
          >
            {[
              { id: 'tentang', label: 'Tentang' },
              { id: 'tahapan', label: 'Tahapan' },
              { id: 'lokasi', label: 'Lokasi' },
              { id: 'kegiatan', label: 'Kegiatan' },
              ...(portalConfig.allowPublicRequests
                ? [{ id: 'ajukan-layanan', label: 'Ajukan Layanan' }]
                : []),
            ].map((item) => {
              const isCurrent = activeNavSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={isCurrent ? 'location' : undefined}
                  className={`relative px-3.5 py-2 rounded-lg transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                    isCurrent
                      ? 'text-white bg-white/14'
                      : 'text-[#EAE3FA] hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    aria-hidden="true"
                    className={`absolute left-3.5 right-3.5 -bottom-0.5 h-[2.5px] rounded-full transition-all duration-200 ${
                      isCurrent ? 'bg-[#FBBF24] opacity-100' : 'bg-[#C4B5FD] opacity-0'
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Single High-Contrast Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={isAuthenticated ? onEnterApp : onSignIn}
              className="min-h-[42px] px-5 py-2.5 rounded-xl bg-white hover:bg-[#FBBF24] text-[#220E47] text-sm font-bold shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)] transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
            >
              {isAuthenticated ? 'Buka Workspace' : 'Masuk Aplikasi'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-10 h-10 rounded-xl border border-white/25 bg-white/12 flex items-center justify-center text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Signature Royal Purple & Warm Gold Accent Bottom Line */}
        <div
          aria-hidden="true"
          className="h-[2.5px] w-full bg-gradient-to-r from-[#5B21B6] via-[#F59E0B] to-[#7C3AED]"
        />

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#1B0A3A] border-b border-[#7C3AED]/30 shadow-2xl">
            <nav className="max-w-[1160px] mx-auto px-5 py-4 flex flex-col gap-1.5 text-[15px] font-semibold">
              {[
                { id: 'tentang', label: 'Tentang MOVE' },
                { id: 'tahapan', label: '4 Tahapan MOVE' },
                { id: 'lokasi', label: 'Lokasi & Peta Layanan' },
                { id: 'kegiatan', label: 'Kegiatan & Cerita' },
                ...(portalConfig.allowPublicRequests
                  ? [{ id: 'ajukan-layanan', label: 'Ajukan Layanan Gratis' }]
                  : []),
                ...(partnerSchools.length > 0
                  ? [{ id: 'terdekat', label: 'MOVE Terdekat' }]
                  : []),
              ].map((item) => {
                const isCurrent = activeNavSection === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`min-h-[44px] px-4 py-2.5 rounded-xl flex items-center justify-between transition-colors ${
                      isCurrent
                        ? 'bg-[#5B21B6] text-white'
                        : 'text-[#EAE3FA] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isCurrent && <span className="text-xs font-bold text-[#FBBF24]">Aktif</span>}
                  </a>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      <main id="beranda">
        {/* HERO SECTION — Signature SMKN 1 Geger Royal Purple Architectural Backdrop */}
        <section className="relative overflow-hidden move-hero-surface text-white">
          <div className="relative max-w-[1160px] mx-auto px-5 sm:px-6 pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-24">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] gap-12 lg:gap-14 items-center">
              {/* Left Editorial Copy */}
              <div>
                <div className="inline-flex items-center gap-3 text-xs sm:text-[13px] font-bold tracking-[0.14em] text-[#FCD34D] mb-5">
                  <span className="w-8 h-[2.5px] rounded-full bg-[#F59E0B]" aria-hidden="true" />
                  <span>{portalConfig.heroEyebrow}</span>
                </div>

                <h1 className="text-[2.75rem] sm:text-[3.6rem] lg:text-[4.2rem] font-extrabold tracking-[-0.035em] leading-[1.04] text-white mb-6 [text-wrap:balance]">
                  <span className="block">{portalConfig.heroLine1}</span>
                  <span className="block text-[#FBBF24] relative w-fit">
                    {portalConfig.heroLine2}
                    <span
                      aria-hidden="true"
                      className="block h-[4px] w-full rounded-full bg-[#FBBF24]/35 -mt-1"
                    />
                  </span>
                  <span className="block">{portalConfig.heroLine3}</span>
                </h1>

                <p className="text-base sm:text-[17px] text-[#E4DCF7] leading-[1.75] max-w-[520px] mb-8">
                  {portalConfig.heroDescription}
                </p>

                <div className="flex flex-wrap items-center gap-3.5">
                  {portalConfig.allowPublicRequests && (
                    <a
                      href="#ajukan-layanan"
                      className="min-h-[48px] inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#1A0A36] text-sm font-extrabold shadow-[0_14px_30px_-12px_rgba(245,158,11,0.65)] transition-all hover:-translate-y-0.5 whitespace-nowrap"
                    >
                      <span>Ajukan Layanan Gratis</span>
                      <ArrowRight className="w-4 h-4" />
                    </a>
                  )}
                  <a
                    href="#lokasi"
                    className="min-h-[48px] inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 text-white text-sm font-semibold backdrop-blur-xs transition-all whitespace-nowrap"
                  >
                    <span>Lihat Sebaran &amp; Peta</span>
                    <ArrowDown className="w-4 h-4" />
                  </a>
                </div>
              </div>

              {/* Right Official Hero Photo */}
              <div className="relative animate-move-float">
                <div className="relative rounded-[28px] overflow-hidden border border-white/20 bg-[#2A1254] aspect-[4/3] shadow-[0_32px_70px_-24px_rgba(12,4,28,0.8)] ring-1 ring-[#A78BFA]/25">
                  <MoveImage
                    src={portalConfig.heroImage || OFFICIAL_MOVE_ASSETS.hero}
                    alt={portalConfig.heroBadge}
                    className="w-full h-full object-cover"
                    fallbackLabel="MOVE SMKN 1 Geger"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#160730]/85 via-[#160730]/35 to-transparent pointer-events-none" />
                  <div className="absolute left-5 bottom-5 bg-white/95 backdrop-blur-md text-[#1E0C3F] text-xs sm:text-[13px] font-bold px-4 py-2 rounded-xl shadow-md border border-white/80">
                    {portalConfig.heroBadge}
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* Soft curved bottom fade into pearl-lavender canvas */}
          <div
            aria-hidden="true"
            className="h-1 w-full bg-gradient-to-r from-[#5B21B6] via-[#A78BFA] to-[#F59E0B]/70"
          />
        </section>

        {/* TENTANG MOVE — Layered Pearl-Lavender Editorial Canvas */}
        <section id="tentang" className="py-16 sm:py-24 move-pearl-canvas scroll-mt-20">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-6">
            <div className="max-w-2xl mb-10">
              <div className="text-xs font-bold tracking-[0.14em] text-[#6D28D9] mb-2.5">
                Tentang MOVE SMKN 1 Geger
              </div>
              <h2 className="text-3xl sm:text-[2.35rem] font-extrabold tracking-[-0.03em] leading-[1.16] text-[#1A1033] [text-wrap:balance]">
                {portalConfig.aboutHeading}
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-7 items-stretch">
              {/* Main About Card */}
              <div className="bg-white/92 border border-[#DFD5F5] rounded-[26px] p-7 sm:p-9 shadow-[0_14px_38px_-24px_rgba(91,33,182,0.22)] flex flex-col justify-between">
                <div className="space-y-4 text-[15px] sm:text-base text-[#443B5C] leading-[1.8]">
                  <p>{portalConfig.aboutParagraph1}</p>
                  <p>{portalConfig.aboutParagraph2}</p>
                </div>

                {/* 3 Pillars */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
                  {[
                    {
                      icon: GraduationCap,
                      title: 'Belajar',
                      desc: 'Menerapkan kompetensi dalam situasi nyata.',
                    },
                    {
                      icon: Wrench,
                      title: 'Melayani',
                      desc: 'Keahlian murid memberi manfaat langsung.',
                    },
                    {
                      icon: Handshake,
                      title: 'Berdampak',
                      desc: 'Pengalaman tumbuh menjadi kontribusi.',
                    },
                  ].map(({ icon: Icon, title, desc }) => (
                    <div
                      key={title}
                      className="bg-[#FAF8FF] border border-[#E5DDF7] rounded-2xl p-4 sm:p-5 flex flex-col gap-2"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#EFE8FD] text-[#5B21B6] flex items-center justify-center mb-1">
                        <Icon className="w-5 h-5" />
                      </div>
                      <strong className="text-[15px] font-bold text-[#1A1033]">{title}</strong>
                      <small className="text-xs sm:text-[13px] text-[#5D5475] leading-relaxed">
                        {desc}
                      </small>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Square Photo Card */}
              <div className="bg-white/92 border border-[#DFD5F5] rounded-[26px] p-3.5 shadow-[0_14px_38px_-24px_rgba(91,33,182,0.22)] flex">
                <div className="w-full rounded-[20px] overflow-hidden bg-[#EFE8FD] min-h-[300px]">
                  <MoveImage
                    src={portalConfig.aboutImage || OFFICIAL_MOVE_ASSETS.tentang}
                    alt="Foto Tentang MOVE"
                    className="w-full h-full object-cover"
                    fallbackLabel="Foto Tentang MOVE"
                  />
                </div>
              </div>
            </div>

            {/* Signature Royal Purple Quote Block */}
            <div className="mt-8 move-royal-panel border border-[#6D28D9]/40 rounded-[26px] px-7 py-10 sm:px-12 sm:py-12 text-center shadow-[0_24px_54px_-26px_rgba(36,15,74,0.65)]">
              <div
                aria-hidden="true"
                className="text-5xl sm:text-6xl font-serif leading-none text-[#FBBF24] mb-2 select-none"
              >
                &ldquo;
              </div>
              <p className="text-lg sm:text-2xl font-bold tracking-[-0.02em] text-white max-w-3xl mx-auto leading-snug [text-wrap:balance]">
                {portalConfig.aboutQuote}
              </p>
            </div>
          </div>
        </section>

        {/* 4 TAHAPAN SIKLUS MOVE (#tahapan) — Soft Lavender Mist Canvas */}
        <section id="tahapan" className="py-16 sm:py-24 move-lavender-canvas border-y border-[#E2D8F6] scroll-mt-20">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
              <div className="max-w-2xl">
                <div className="text-xs font-bold tracking-[0.14em] text-[#6D28D9] mb-2.5">
                  Siklus Pembelajaran MOVE
                </div>
                <h2 className="text-3xl sm:text-[2.35rem] font-extrabold tracking-[-0.03em] leading-[1.15] text-[#1A1033] mb-3 [text-wrap:balance]">
                  4 Tahapan MOVE dari observasi hingga berdampak.
                </h2>
                <p className="text-sm sm:text-base text-[#52496B] leading-relaxed">
                  Setiap proyek pelayanan masyarakat di SMKN 1 Geger dijalankan secara terstruktur
                  melalui empat tahapan yang terukur dan diverifikasi guru pembimbing.
                </p>
              </div>
              <p className="text-xs font-medium text-[#5B21B6] shrink-0">
                Pilih tahap untuk melihat fokus kegiatan dan luaran siswa
              </p>
            </div>

            {/* 4 Stage Selector Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {moveStages.map((stage, idx) => {
                const Icon = stage.icon;
                const isActive = idx === selectedStageIndex;
                return (
                  <button
                    key={stage.order}
                    type="button"
                    onClick={() => setSelectedStageIndex(idx)}
                    aria-pressed={isActive}
                    className={`text-left rounded-[24px] p-6 border transition-all duration-200 flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] ${
                      isActive
                        ? 'move-royal-panel border-[#6D28D9] text-white shadow-[0_22px_42px_-18px_rgba(76,29,149,0.58)] -translate-y-0.5'
                        : 'bg-white/95 border-[#DFD5F5] text-[#1A1033] hover:border-[#7C3AED] hover:bg-white hover:shadow-sm'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-5">
                        <span
                          className={`text-2xl font-extrabold font-mono-num tracking-tight ${
                            isActive ? 'text-[#FBBF24]' : 'text-[#5B21B6]'
                          }`}
                        >
                          {stage.order}
                        </span>
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                            isActive
                              ? 'bg-white/14 text-[#FBBF24]'
                              : 'bg-[#EFE8FD] text-[#5B21B6]'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                      </div>

                      <h3
                        className={`text-lg font-extrabold tracking-tight mb-1 ${
                          isActive ? 'text-white' : 'text-[#1A1033]'
                        }`}
                      >
                        {stage.title}
                      </h3>
                      <p
                        className={`text-xs font-semibold mb-3 ${
                          isActive ? 'text-[#FCD34D]' : 'text-[#6D28D9]'
                        }`}
                      >
                        {stage.indonesianTitle}
                      </p>
                      <p
                        className={`text-[13px] leading-relaxed ${
                          isActive ? 'text-[#E5DEF8]' : 'text-[#554C6E]'
                        }`}
                      >
                        {stage.shortDesc}
                      </p>
                    </div>

                    <div
                      className={`mt-5 pt-3.5 border-t text-xs font-semibold flex items-center justify-between ${
                        isActive
                          ? 'border-white/15 text-[#FCD34D]'
                          : 'border-[#ECE5F9] text-[#5B21B6]'
                      }`}
                    >
                      <span>{isActive ? 'Sedang ditampilkan' : 'Lihat rincian'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Stage Detail Strip */}
            {(() => {
              const activeStage = moveStages[selectedStageIndex] || moveStages[0];
              return (
                <div className="mt-6 bg-white/95 border border-[#DFD5F5] rounded-[24px] p-6 sm:p-8 shadow-[0_14px_34px_-22px_rgba(91,33,182,0.22)]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 mb-6 border-b border-[#ECE5F9]">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="text-sm font-extrabold font-mono-num text-[#5B21B6]">
                        Tahap {activeStage.order}
                      </span>
                      <h3 className="text-xl font-extrabold tracking-tight text-[#1A1033]">
                        {activeStage.title}
                      </h3>
                      <span className="text-sm text-[#7B7096]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-sm font-medium text-[#554C6E]">
                        {activeStage.indonesianTitle}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={isAuthenticated ? onEnterApp : onSignIn}
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#5B21B6] hover:text-[#4C1D95] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{isAuthenticated ? 'Kelola Tahapan di Workspace' : 'Masuk untuk Jalankan Proyek'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
                    <div>
                      <p className="text-xs font-bold tracking-[0.08em] text-[#6D28D9] mb-2">
                        Fokus Kegiatan
                      </p>
                      <p className="text-sm text-[#2A2044] leading-relaxed">{activeStage.focus}</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold tracking-[0.08em] text-[#6D28D9] mb-2">
                        Bukti &amp; Luaran Siswa
                      </p>
                      <p className="text-sm text-[#2A2044] leading-relaxed">
                        {activeStage.deliverable}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold tracking-[0.08em] text-[#6D28D9] mb-2">
                        Peran Guru &amp; Verifikasi
                      </p>
                      <p className="text-sm text-[#2A2044] leading-relaxed">
                        {activeStage.verification}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>

        {/* STATISTIK DAMPAK TERVERIFIKASI & SEBARAN LOKASI */}
        <section className="move-pearl-canvas border-b border-[#E2D8F6] py-14 sm:py-20">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-6 space-y-12">
            {/* Signature Royal Purple Executive Impact Card */}
            <div className="move-royal-panel border border-[#7C3AED]/40 rounded-[26px] p-6 sm:p-9 text-white shadow-[0_26px_64px_-24px_rgba(36,15,74,0.68)]">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-5 mb-6 border-b border-white/15">
                <div>
                  <p className="text-xs font-bold tracking-[0.14em] text-[#FCD34D] mb-1">
                    Transparansi Data Riil SMKN 1 Geger
                  </p>
                  <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                    Statistik Dampak Terverifikasi
                  </h2>
                  <p className="text-xs text-[#DDD6FE] mt-1">
                    Seluruh layanan 100% gratis dengan rincian jasa dan suku cadang sesuai kondisi lapangan.
                  </p>
                </div>
                <span className="text-xs font-mono-num font-bold text-[#FBBF24] shrink-0">
                  {loading
                    ? 'Memuat data...'
                    : `${impactStats.verifiedCount} titik desa terverifikasi · ${activeDepts.join(', ')} Aktif`}
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
                <div>
                  <p className="text-xs text-[#D5CBF5] mb-1">Murid Terlibat</p>
                  <p className="text-3xl sm:text-4xl font-extrabold text-white font-mono-num">
                    {impactStats.totalStudents.toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs text-[#C4B5FD] mt-1">
                    {impactStats.groupsCount} kelompok aktif MOVE
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#D5CBF5] mb-1">Lokasi Layanan</p>
                  <p className="text-3xl sm:text-4xl font-extrabold text-white font-mono-num">
                    {impactStats.totalLocations.toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs text-[#C4B5FD] mt-1">Titik desa di wilayah Kab. Madiun</p>
                </div>
                <div>
                  <p className="text-xs text-[#D5CBF5] mb-1">Penerima Manfaat</p>
                  <p className="text-3xl sm:text-4xl font-extrabold text-white font-mono-num">
                    {impactStats.totalBeneficiaries.toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs text-[#C4B5FD] mt-1">Pelanggan &amp; unit dilayani gratis</p>
                </div>
                <div>
                  <p className="text-xs text-[#D5CBF5] mb-1">Total Nilai Layanan Gratis</p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-[#FBBF24] font-mono-num leading-tight">
                    {formatRupiah(impactStats.totalEstimatedValueIdr)}
                  </p>
                  <p className="text-xs text-[#C4B5FD] mt-1">Sesuai kondisi lapangan · Rp 0 bagi warga</p>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-[#DDD6FE]">
                <span>
                  Rincian Keuangan Lapangan:{' '}
                  <strong className="text-white font-mono-num">
                    Jasa Service {formatRupiah(impactStats.tsmServiceFeeIdr)} + Harga Part {formatRupiah(impactStats.tsmPartsCostIdr)}
                  </strong>
                </span>
                <span>
                  Pemeriksaan Teknis:{' '}
                  <strong className="text-white font-mono-num">
                    {impactStats.tsmCheckpoints} titik pengecekan
                  </strong>
                </span>
                <span>
                  Jurusan Aktif Tahun Ini:{' '}
                  <strong className="text-[#FCD34D]">
                    {activeDepts.join(', ')}
                    {activeDepts.length < SMKN1_GEGER_DEPARTMENTS.length
                      ? ' (Jurusan lain tahap persiapan)'
                      : ' (Seluruh Jurusan Aktif)'}
                  </strong>
                </span>
              </div>
            </div>

            {/* SEBARAN LOKASI LAYANAN MOVE (#lokasi) */}
            <div id="lokasi" className="scroll-mt-24 space-y-10">
              <div>
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
                  <div className="max-w-2xl">
                    <div className="text-xs font-bold tracking-[0.14em] text-[#6D28D9] mb-2">
                      Sebaran Lokasi Layanan MOVE
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#1A1033] [text-wrap:balance]">
                      Transparansi setiap titik pelayanan masyarakat.
                    </h2>
                    <p className="text-sm text-[#52496B] mt-1.5">
                      Menampilkan {impactStats.totalLocations} titik desa layanan MOVE terlaksana (
                      {impactStats.groupsCount} kelompok, {impactStats.totalBeneficiaries} layanan)
                      dengan rincian jasa dan part sesuai kondisi lapangan.
                    </p>
                  </div>

                  {/* Department Filter Bar */}
                  <div className="flex flex-wrap items-center gap-1.5 bg-[#EAE2FA]/85 p-1.5 rounded-xl border border-[#D8CBF5]">
                    <button
                      type="button"
                      onClick={() => setLocationDeptFilter('ALL')}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        locationDeptFilter === 'ALL'
                          ? 'bg-[#5B21B6] text-white shadow-xs'
                          : 'text-[#3C2868] hover:bg-white/80 hover:text-[#1A1033]'
                      }`}
                    >
                      Semua ({serviceLocations.length})
                    </button>
                    {SMKN1_GEGER_DEPARTMENTS.map((dept) => {
                      const count = serviceLocations.filter((l) => l.departmentCode === dept.code).length;
                      const active = locationDeptFilter === dept.code;
                      return (
                        <button
                          key={dept.code}
                          type="button"
                          onClick={() => setLocationDeptFilter(dept.code)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-[#5B21B6] text-white shadow-xs'
                              : 'text-[#3C2868] hover:bg-white/80 hover:text-[#1A1033]'
                          }`}
                        >
                          {dept.code} ({count})
                        </button>
                      );
                    })}
                  </div>
                </div>

                {filteredLocations.length === 0 ? (
                  <div className="bg-white/95 border border-[#DFD5F5] rounded-2xl p-8 text-center">
                    <p className="text-sm font-semibold text-[#1A1033] mb-1">
                      Jurusan {locationDeptFilter} belum aktif melaksanakan MOVE pada tahun ini.
                    </p>
                    <p className="text-xs text-[#5D5475] mb-4 max-w-lg mx-auto">
                      Saat ini pelaksanaan MOVE yang berjalan aktif adalah Jurusan Teknik Sepeda Motor
                      (TSM). Masyarakat tetap dapat mengajukan usulan layanan untuk persiapan periode
                      berikutnya.
                    </p>
                    <a
                      href="#ajukan-layanan"
                      onClick={() => {
                        if (locationDeptFilter !== 'ALL') {
                          handleSelectRequestDept(locationDeptFilter as Smkn1DepartmentCode);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5B21B6] hover:text-[#4C1D95]"
                    >
                      <span>Ajukan Usulan Layanan {locationDeptFilter}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ) : (
                  <>
                    <MoveLocationsMap
                      locations={filteredLocations}
                      hubConfig={hubMapConfig}
                      onOpenStory={openStoryModal}
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredLocations.map((loc) => (
                      <article
                        key={loc.id}
                        className="bg-white/95 border border-[#DFD5F5] hover:border-[#7C3AED] rounded-2xl p-5 flex flex-col justify-between transition-all hover:shadow-[0_14px_32px_-20px_rgba(91,33,182,0.35)]"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs text-[#6B6086] mb-2">
                            <span className="font-bold text-[#6D28D9]">
                              {loc.departmentCode} · {loc.groupLabel || loc.departmentName}
                            </span>
                            <span className="font-mono-num">{loc.dateLabel}</span>
                          </div>

                          <h3 className="text-[15px] font-bold text-[#1A1033] leading-snug mb-1.5 flex items-start gap-1.5">
                            <MapPin className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                            <span>{loc.location}</span>
                          </h3>

                          <p className="text-xs text-[#554C6E] line-clamp-2 mb-1">
                            {loc.serviceLabel}
                          </p>
                          <p className="text-xs text-[#443B5C] line-clamp-1 mb-4">
                            Pelanggan: <strong className="text-[#1A1033]">{loc.partnerName}</strong>
                          </p>

                          <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#EFE8FD] text-xs">
                            <div>
                              <p className="text-[11px] text-[#6B6086]">Tim Siswa</p>
                              <p className="font-bold text-[#1A1033] font-mono-num">
                                {loc.studentsCount} murid
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] text-[#6B6086]">Dilayani</p>
                              <p className="font-bold text-[#1A1033] font-mono-num">
                                {loc.beneficiariesCount} {loc.departmentCode === 'TSM' ? 'motor' : 'warga'}
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] text-[#6B6086]">Nilai Gratis</p>
                              <p className="font-bold text-[#5B21B6] font-mono-num">
                                {formatRupiah(loc.estimatedValueIdr)}
                              </p>
                            </div>
                          </div>

                          {loc.serviceFeeIdr !== undefined && loc.partsCostIdr !== undefined && (
                            <p className="text-[11px] text-[#665C82] mt-2 font-mono-num">
                              Jasa {formatRupiah(loc.serviceFeeIdr)} + Part {formatRupiah(loc.partsCostIdr)} · 100% Gratis
                            </p>
                          )}
                        </div>

                        <div className="mt-3.5 pt-3 border-t border-[#F2ECFC] flex items-center justify-between gap-3 text-xs">
                          <span className="text-[#665C82] truncate">
                            {loc.teamMembersLabel || loc.supervisorName}
                          </span>
                          <div className="flex items-center gap-3 shrink-0">
                            {loc.latitude !== null && loc.longitude !== null && (
                              <a
                                href={`https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-[#57506B] hover:text-[#5B21B6]"
                              >
                                Peta
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openStoryModal(loc.storyRef)}
                              className="inline-flex items-center gap-1 font-bold text-[#5B21B6] hover:text-[#4C1D95] cursor-pointer"
                            >
                              <span>Detail</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                    </div>
                  </>
                )}
              </div>

              {/* REKAP DATA RIIL PELANGGAN MOVE (COLLAPSED BY DEFAULT WITH SHOW MORE) */}
              <div className="bg-white/95 border border-[#DFD5F5] rounded-2xl p-5 sm:p-6 shadow-[0_12px_32px_-22px_rgba(91,33,182,0.22)]">
                <div
                  className={`flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    showRealTsmRecap ? 'pb-5 mb-5 border-b border-[#ECE5F9]' : ''
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold tracking-[0.12em] text-[#6D28D9] mb-1">
                      Data Riil Pelaksanaan MOVE · {activeDepts.join(', ')}
                    </p>
                    <h3 className="text-lg sm:text-xl font-extrabold text-[#1A1033]">
                      Rekap {effectiveServiceRecords.length} Pelanggan &amp; Rincian Biaya Gratis (
                      {dynamicRecapGroups.length} Kelompok · {recordLocations.length} Desa)
                    </h3>
                    <p className="text-xs text-[#5D5475] mt-1">
                      {showRealTsmRecap ? (
                        <>
                          Layanan masyarakat 100% gratis tercatat langsung dari Workspace MOVE. Demi
                          privasi warga, nomor telepon pelanggan tidak ditampilkan ke publik.
                        </>
                      ) : (
                        <>
                          {effectiveServiceRecords.length} layanan · {impactStats.tsmCheckpoints}{' '}
                          titik pengecekan · Total nilai gratis{' '}
                          <strong className="text-[#5B21B6] font-mono-num">
                            {formatRupiah(impactStats.tsmServiceFeeIdr + impactStats.tsmPartsCostIdr)}
                          </strong>{' '}
                          (Jasa {formatRupiah(impactStats.tsmServiceFeeIdr)} + Part{' '}
                          {formatRupiah(impactStats.tsmPartsCostIdr)}).
                        </>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-expanded={showRealTsmRecap}
                    onClick={() => setShowRealTsmRecap((prev) => !prev)}
                    className={`min-h-[42px] px-5 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer ${
                      showRealTsmRecap
                        ? 'bg-[#EFE8FD] hover:bg-[#E4D9FA] text-[#4C1D95] border border-[#D8CBF5]'
                        : 'bg-[#5B21B6] hover:bg-[#4C1D95] text-white shadow-xs'
                    }`}
                  >
                    <span>{showRealTsmRecap ? 'Sembunyikan Rincian' : 'Show More'}</span>
                    {showRealTsmRecap ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {showRealTsmRecap && (
                  <>
                    {/* Dynamic Group Filter Tabs */}
                    <div className="flex flex-wrap items-center gap-1.5 mb-5">
                      <button
                        type="button"
                        onClick={() => setRecapGroupFilter('ALL')}
                        className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          recapGroupFilter === 'ALL'
                            ? 'bg-[#5B21B6] border-[#5B21B6] text-white'
                            : 'bg-[#FAF8FF] border-[#DFD5F5] text-[#443B5C] hover:border-[#7C3AED]'
                        }`}
                      >
                        Semua ({effectiveServiceRecords.length})
                      </button>
                      {dynamicRecapGroups.map((g) => (
                        <button
                          key={g.key}
                          type="button"
                          onClick={() => setRecapGroupFilter(g.key)}
                          className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                            recapGroupFilter === g.key
                              ? 'bg-[#5B21B6] border-[#5B21B6] text-white'
                              : 'bg-[#FAF8FF] border-[#DFD5F5] text-[#443B5C] hover:border-[#7C3AED]'
                          }`}
                        >
                          {g.groupLabel} ({g.customersCount})
                        </button>
                      ))}
                    </div>

                    {/* 6 Inspection Checkpoints Strip */}
                    <div className="mb-5 bg-[#FAF8FF] border border-[#E5DDF7] rounded-xl p-4">
                      <p className="text-[11px] font-bold tracking-wide text-[#5B21B6] mb-2">
                        Standar 6 Titik Pengecekan MOVE TSM (5 Titik Motor Pendingin Udara · 6 Titik Motor Radiator)
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs text-[#1A1033]">
                        {TSM_INSPECTION_CHECKPOINTS.map((cp) => (
                          <div key={cp.order} className="flex items-center gap-1.5 font-medium">
                            <span className="font-mono-num font-bold text-[#6D28D9]">{cp.order}.</span>
                            <span>{cp.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Dynamic Group Summary Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
                      {dynamicRecapGroups.map((g) => {
                        const isFocused = recapGroupFilter === g.key;
                        return (
                          <button
                            key={g.key}
                            type="button"
                            onClick={() =>
                              setRecapGroupFilter((cur) => (cur === g.key ? 'ALL' : g.key))
                            }
                            className={`text-left rounded-xl p-4 border transition-colors cursor-pointer ${
                              isFocused
                                ? 'bg-[#EFE8FD] border-[#6D28D9]'
                                : 'bg-[#FAF8FF] border-[#E5DDF7] hover:border-[#7C3AED]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-xs font-extrabold text-[#1A1033]">{g.groupLabel}</span>
                              <span className="text-xs font-mono-num font-bold text-[#5B21B6]">
                                {formatRupiah(g.totalValueIdr)}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-[#6D28D9] mb-1">
                              {g.students.join(' · ')}
                            </p>
                            <p className="text-[11px] text-[#5D5475] leading-relaxed">
                              {g.customersCount} layanan · {g.villages.join(', ')} ({g.dates.join(' & ')})
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    {/* Responsive Data Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-[#DFD5F5] text-[#5B21B6] bg-[#FAF8FF]">
                            <th className="py-2.5 px-2 font-bold whitespace-nowrap">Tanggal</th>
                            <th className="py-2.5 pr-3 font-bold whitespace-nowrap">Kelompok &amp; Tim</th>
                            <th className="py-2.5 pr-3 font-bold whitespace-nowrap">Pelanggan</th>
                            <th className="py-2.5 pr-3 font-bold whitespace-nowrap">Objek &amp; Kode</th>
                            <th className="py-2.5 pr-3 font-bold whitespace-nowrap">Lokasi Desa</th>
                            <th className="py-2.5 pr-3 font-bold text-center whitespace-nowrap">Titik Cek</th>
                            <th className="py-2.5 pr-3 font-bold text-right whitespace-nowrap">Jasa Gratis</th>
                            <th className="py-2.5 pr-3 font-bold text-right whitespace-nowrap">Harga Part</th>
                            <th className="py-2.5 px-2 font-bold text-right whitespace-nowrap">Total Nilai</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE8FD]">
                          {filteredRecapRecords.map((rec) => (
                            <tr key={rec.id} className="hover:bg-[#FAF8FF]">
                              <td className="py-2.5 px-2 text-[#554C6E] whitespace-nowrap">
                                {rec.dateLabel}
                              </td>
                              <td className="py-2.5 pr-3 whitespace-nowrap">
                                <span className="font-bold text-[#1A1033]">
                                  {rec.departmentCode} · {rec.groupLabel}
                                </span>
                                <span className="block text-[11px] text-[#6B6086]">
                                  {rec.students.map((s) => s.split(' ')[0]).join(', ')}
                                </span>
                              </td>
                              <td className="py-2.5 pr-3 whitespace-nowrap">
                                <span className="font-semibold text-[#1A1033]">{rec.customerName}</span>
                                <span className="block text-[11px] text-[#6B6086]">{rec.occupation}</span>
                              </td>
                              <td className="py-2.5 pr-3 whitespace-nowrap">
                                <span className="font-medium text-[#1A1033]">{rec.vehicleType}</span>
                                {rec.plateNumber && (
                                  <span className="block text-[11px] font-mono-num text-[#6B6086]">
                                    {rec.plateNumber}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 pr-3 min-w-[170px]">
                                <a
                                  href={`https://www.google.com/maps?q=${rec.latitude},${rec.longitude}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#1A1033] hover:text-[#5B21B6] font-medium transition-colors"
                                >
                                  {rec.villageShort}
                                </a>
                              </td>
                              <td className="py-2.5 pr-3 text-center font-mono-num font-bold text-[#1A1033] whitespace-nowrap">
                                {rec.checkpointCount}/6
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-[#443B5C] whitespace-nowrap">
                                {formatRupiah(rec.serviceFeeIdr)}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-[#443B5C] whitespace-nowrap">
                                {formatRupiah(rec.partsCostIdr)}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono-num font-bold text-[#5B21B6] whitespace-nowrap">
                                {formatRupiah(rec.totalValueIdr)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t-2 border-[#D8CBF5] bg-[#F4EFFC] font-bold text-[#1A1033]">
                            <td colSpan={5} className="py-3 px-2">
                              Total ({filteredRecapTotals.count} layanan dilayani 100% gratis)
                            </td>
                            <td className="py-3 pr-3 text-center font-mono-num">
                              {filteredRecapTotals.checkpoints} titik
                            </td>
                            <td className="py-3 pr-3 text-right font-mono-num">
                              {formatRupiah(filteredRecapTotals.serviceFee)}
                            </td>
                            <td className="py-3 pr-3 text-right font-mono-num">
                              {formatRupiah(filteredRecapTotals.partsCost)}
                            </td>
                            <td className="py-3 px-2 text-right font-mono-num text-[#5B21B6]">
                              {formatRupiah(filteredRecapTotals.totalValue)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#ECE5F9] flex justify-center">
                      <button
                        type="button"
                        onClick={() => setShowRealTsmRecap(false)}
                        className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#EFE8FD] hover:bg-[#E4D9FA] border border-[#D8CBF5] text-xs font-bold text-[#4C1D95] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <span>Sembunyikan Rincian</span>
                        <ChevronUp className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* CERITA MOVE (#kegiatan) — Soft Lavender Canvas */}
        <section id="kegiatan" className="py-16 sm:py-24 move-lavender-canvas scroll-mt-20">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <div className="text-xs font-bold tracking-[0.14em] text-[#6D28D9] mb-2.5">
                  Cerita MOVE
                </div>
                <h2 className="text-3xl sm:text-[2.35rem] font-extrabold tracking-[-0.03em] leading-[1.15] text-[#1A1033] mb-3">
                  Jejak service kami.
                </h2>
                <p className="text-sm sm:text-base text-[#52496B] leading-relaxed">
                  Setiap kegiatan menyimpan cerita, pengalaman, dan kontribusi siswa di tengah
                  masyarakat.
                </p>
              </div>
              <p className="text-xs font-mono-num font-semibold text-[#5B21B6]">
                Menampilkan {paginatedStories.length} dari {allStories.length} kegiatan
              </p>
            </div>

            {/* Activity Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedStories.map((story) => (
                <article
                  key={story.id}
                  className="group bg-white/95 border border-[#DFD5F5] hover:border-[#7C3AED] rounded-[24px] overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_42px_-20px_rgba(91,33,182,0.34)]"
                >
                  <button
                    type="button"
                    onClick={() => openStoryModal(story)}
                    className="text-left flex-1 flex flex-col cursor-pointer focus:outline-none"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFE8FD] relative">
                      <MoveImage
                        src={story.fotoUtama}
                        alt={story.judul}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      <span className="absolute top-3.5 left-3.5 bg-[#1E0C3F]/88 backdrop-blur-sm text-white text-xs font-semibold px-3 py-1 rounded-lg border border-white/15">
                        {story.kendaraan}
                      </span>
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#6B6086] mb-2.5">
                          <Calendar className="w-3.5 h-3.5 text-[#6D28D9] shrink-0" />
                          <span>{story.tanggalLabel}</span>
                        </div>
                        <h3 className="text-[16px] font-bold text-[#1A1033] leading-snug line-clamp-2 mb-3 group-hover:text-[#5B21B6] transition-colors">
                          {story.judul}
                        </h3>
                        <p className="flex items-start gap-1.5 text-xs sm:text-[13px] text-[#5D5475] line-clamp-2">
                          <MapPin className="w-3.5 h-3.5 text-[#7C3AED] mt-0.5 shrink-0" />
                          <span>{story.lokasi}</span>
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#F1ECFA] flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#443B5C] truncate max-w-[60%]">
                          {story.siswa[0]?.nama || story.pelanggan}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#5B21B6] whitespace-nowrap">
                          <span>Lihat cerita</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </div>
                  </button>
                </article>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <nav
                aria-label="Navigasi halaman cerita MOVE"
                className="mt-10 flex items-center justify-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => handlePageChange(safePage - 1)}
                  disabled={safePage <= 1}
                  aria-label="Halaman sebelumnya"
                  className="w-10 h-10 rounded-xl border border-[#D8CBF5] bg-white flex items-center justify-center text-[#1A1033] hover:border-[#6D28D9] hover:text-[#5B21B6] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => handlePageChange(page)}
                    aria-current={page === safePage ? 'page' : undefined}
                    className={`w-10 h-10 rounded-xl text-sm font-bold font-mono-num transition-colors cursor-pointer ${
                      page === safePage
                        ? 'bg-[#5B21B6] text-white shadow-xs'
                        : 'bg-white border border-[#D8CBF5] text-[#443B5C] hover:border-[#6D28D9] hover:text-[#5B21B6]'
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => handlePageChange(safePage + 1)}
                  disabled={safePage >= totalPages}
                  aria-label="Halaman berikutnya"
                  className="w-10 h-10 rounded-xl border border-[#D8CBF5] bg-white flex items-center justify-center text-[#1A1033] hover:border-[#6D28D9] hover:text-[#5B21B6] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </nav>
            )}
          </div>
        </section>

        {/* OPTIONAL LIVE CMS / TESTIMONIAL STRIP */}
        {(cmsContents.length > 0 || testimonials.length > 0) && (
          <section className="py-16 move-pearl-canvas border-t border-[#E2D8F6]">
            <div className="max-w-[1160px] mx-auto px-5 sm:px-6 space-y-12">
              {cmsContents.length > 0 && (
                <div>
                  <div className="mb-7">
                    <div className="text-xs font-bold tracking-[0.14em] text-[#6D28D9] mb-2">
                      Publikasi Sekolah
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#1A1033]">
                      Berita &amp; Prestasi Terbaru.
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {cmsContents.slice(0, 3).map((item) => (
                      <article
                        key={item.id}
                        className="bg-white/95 border border-[#DFD5F5] rounded-[22px] overflow-hidden flex flex-col shadow-xs"
                      >
                        <div className="aspect-[16/9] bg-[#EFE8FD]">
                          <MoveImage
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-5 flex-1 flex flex-col justify-between">
                          <div>
                            <p className="text-xs font-semibold text-[#6D28D9] mb-1.5">
                              {item.category} · {item.eventDate}
                            </p>
                            <h3 className="text-base font-bold text-[#1A1033] mb-2 leading-snug">
                              {item.title}
                            </h3>
                            <p className="text-sm text-[#554C6E] line-clamp-3">{item.excerpt}</p>
                          </div>
                          <p className="text-xs text-[#7B7096] mt-4 pt-3 border-t border-[#EFE8FD]">
                            Oleh {item.authorName}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {testimonials.length > 0 && (
                <div>
                  <div className="mb-6">
                    <div className="text-xs font-bold tracking-[0.14em] text-[#6D28D9] mb-2">
                      Suara Masyarakat
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#1A1033]">
                      Testimoni Mitra &amp; Warga.
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {testimonials.slice(0, 4).map((t) => (
                      <blockquote
                        key={t.id}
                        className="bg-white/95 border border-[#DFD5F5] rounded-[22px] p-6 flex flex-col justify-between shadow-xs"
                      >
                        <p className="text-sm sm:text-base text-[#1A1033] leading-relaxed mb-4">
                          &ldquo;{t.testimonial}&rdquo;
                        </p>
                        <footer className="flex items-center justify-between text-xs text-[#5D5475] pt-3 border-t border-[#EFE8FD]">
                          <span>
                            <strong className="text-[#1A1033]">{t.partnerName}</strong> · {t.location}
                          </span>
                          <span className="font-mono-num font-bold text-[#5B21B6]">
                            {t.rating.toFixed(1)} / 5.0
                          </span>
                        </footer>
                      </blockquote>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* AJUKAN LAYANAN GRATIS MASYARAKAT (#ajukan-layanan) */}
        {portalConfig.allowPublicRequests && (
        <section id="ajukan-layanan" className="py-16 sm:py-24 move-pearl-canvas border-t border-[#E2D8F6] scroll-mt-20">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.05fr] gap-10 lg:gap-12 items-start">
              {/* Left Column: 5 Jurusan Free Service Menu */}
              <div>
                <div className="text-xs font-bold tracking-[0.14em] text-[#6D28D9] mb-2.5">
                  Layanan Masyarakat 100% Gratis
                </div>
                <h2 className="text-3xl sm:text-[2.25rem] font-extrabold tracking-[-0.03em] leading-[1.15] text-[#1A1033] mb-4 [text-wrap:balance]">
                  Ajukan layanan praktik siswa SMKN 1 Geger ke lokasi Anda.
                </h2>
                <p className="text-sm sm:text-[15px] text-[#52496B] leading-relaxed mb-6">
                  Warga, pelaku UMKM, pemerintah desa, maupun lembaga pendidikan dapat mengajukan
                  kebutuhan layanan tanpa dipungut biaya. Setiap tim terdiri dari 2–5 murid dan
                  didampingi langsung oleh 1 guru pembimbing.
                </p>

                <div className="space-y-3">
                  {SMKN1_GEGER_DEPARTMENTS.map((dept) => {
                    const active = reqDeptCode === dept.code;
                    const isDeptActive = activeDepts.includes(dept.code);
                    return (
                      <button
                        key={dept.code}
                        type="button"
                        onClick={() => handleSelectRequestDept(dept.code)}
                        className={`w-full text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#EFE8FD] border-[#6D28D9] shadow-xs'
                            : 'bg-white/90 border-[#DFD5F5] hover:border-[#7C3AED] hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-sm font-bold text-[#1A1033]">
                            {dept.code} — {dept.name}
                          </span>
                          <span
                            className={`text-[11px] font-bold whitespace-nowrap ${
                              isDeptActive ? 'text-[#5B21B6]' : 'text-[#6B6086]'
                            }`}
                          >
                            {isDeptActive
                              ? dept.code === 'TSM'
                                ? 'Aktif Tahun Ini · Jasa Rp 40.000 Gratis'
                                : 'Aktif Tahun Ini · 100% Gratis'
                              : 'Belum Aktif · Usulan Dibuka'}
                          </span>
                        </div>
                        <p className="text-xs text-[#554C6E] leading-relaxed">{dept.meta}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Customer Request Form */}
              <div className="bg-white/95 border border-[#DFD5F5] rounded-[26px] p-6 sm:p-8 shadow-[0_18px_42px_-24px_rgba(91,33,182,0.28)]">
                {submittedTicket ? (
                  <div className="bg-[#FAF8FF] border border-emerald-200 rounded-2xl p-6 sm:p-7 space-y-4">
                    <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs font-bold tracking-wider text-emerald-700 mb-1">
                        Pengajuan Layanan Diterima
                      </p>
                      <h3 className="text-xl font-extrabold text-[#1A1033]">
                        Terima kasih, {submittedTicket.partnerName}.
                      </h3>
                      <p className="text-sm text-[#554C6E] mt-1.5 leading-relaxed">
                        Permintaan layanan gratis jurusan{' '}
                        <strong className="text-[#1A1033]">{submittedTicket.departmentName}</strong> (
                        {submittedTicket.serviceCategory}) telah masuk ke sistem manajemen MOVE SMKN 1
                        Geger untuk dijadwalkan bersama guru pembimbing dan tim siswa.
                      </p>
                    </div>
                    <div className="bg-white border border-[#DFD5F5] rounded-xl p-3.5 text-xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#5D5475]">Kode Referensi Pengajuan</span>
                        <span className="font-mono-num font-bold text-[#5B21B6]">{submittedTicket.id}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F1ECFA]">
                        <span className="text-[#5D5475]">Lokasi</span>
                        <span className="font-semibold text-[#1A1033] text-right">{submittedTicket.location}</span>
                      </div>
                      {submittedTicket.latitude !== null && submittedTicket.longitude !== null && (
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F1ECFA]">
                          <span className="inline-flex items-center gap-1 text-[#5B21B6] font-semibold">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Tag Peta Tercatat</span>
                          </span>
                          <a
                            href={`https://www.google.com/maps?q=${submittedTicket.latitude},${submittedTicket.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono-num font-bold text-[#5B21B6] hover:underline"
                          >
                            <span>
                              {submittedTicket.latitude.toFixed(5)}, {submittedTicket.longitude.toFixed(5)}
                            </span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubmittedTicket(null)}
                      className="min-h-[44px] w-full rounded-xl bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                      Ajukan Layanan Lainnya
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitPublicRequest} className="space-y-4">
                    <div className="pb-4 border-b border-[#ECE5F9]">
                      <h3 className="text-lg font-extrabold text-[#1A1033]">
                        Formulir Permintaan Layanan Pelanggan
                      </h3>
                      <p className="text-xs text-[#5D5475] mt-1">
                        Tidak perlu login — ajukan langsung kebutuhan Anda agar ditindaklanjuti tim MOVE SMKN 1 Geger.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="pub-req-partner"
                          className="block text-xs font-bold text-[#1A1033] mb-1.5"
                        >
                          Nama Pelanggan / Mitra / Instansi
                        </label>
                        <input
                          id="pub-req-partner"
                          type="text"
                          required
                          value={reqPartnerName}
                          onChange={(e) => setReqPartnerName(e.target.value)}
                          placeholder="Contoh: Ibu Siti / UMKM Keripik / Balai Desa Uteran"
                          className="w-full min-h-[44px] rounded-xl border border-[#D8CBF5] bg-[#FAF8FF] px-3.5 text-sm text-[#1A1033] focus:bg-white focus:outline-none focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="pub-req-org"
                          className="block text-xs font-bold text-[#1A1033] mb-1.5"
                        >
                          Kategori Pemohon
                        </label>
                        <select
                          id="pub-req-org"
                          value={reqOrgType}
                          onChange={(e) => setReqOrgType(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-[#D8CBF5] bg-[#FAF8FF] px-3.5 text-sm text-[#1A1033] focus:bg-white focus:outline-none focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15"
                        >
                          <option value="Warga / Perorangan">Warga / Perorangan</option>
                          <option value="Pelaku UMKM">Pelaku UMKM</option>
                          <option value="Pemerintah Desa">Pemerintah Desa</option>
                          <option value="Sekolah / Lembaga">Sekolah / Lembaga</option>
                          <option value="Kelompok Masyarakat / Takmir">Kelompok Masyarakat / Takmir</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="pub-req-dept"
                          className="block text-xs font-bold text-[#1A1033] mb-1.5"
                        >
                          Jurusan SMKN 1 Geger
                        </label>
                        <select
                          id="pub-req-dept"
                          value={reqDeptCode}
                          onChange={(e) =>
                            handleSelectRequestDept(e.target.value as Smkn1DepartmentCode)
                          }
                          className="w-full min-h-[44px] rounded-xl border border-[#D8CBF5] bg-[#FAF8FF] px-3.5 text-sm text-[#1A1033] focus:bg-white focus:outline-none focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15"
                        >
                          {SMKN1_GEGER_DEPARTMENTS.map((dept) => (
                            <option key={dept.code} value={dept.code}>
                              {dept.code} — {dept.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="pub-req-service"
                          className="block text-xs font-bold text-[#1A1033] mb-1.5"
                        >
                          Jenis Layanan
                        </label>
                        <select
                          id="pub-req-service"
                          value={reqServiceCategory}
                          onChange={(e) => setReqServiceCategory(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-[#D8CBF5] bg-[#FAF8FF] px-3.5 text-sm text-[#1A1033] focus:bg-white focus:outline-none focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15"
                        >
                          {selectedReqDept.serviceCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_160px] gap-4">
                      <div>
                        <label
                          htmlFor="pub-req-location"
                          className="block text-xs font-bold text-[#1A1033] mb-1.5"
                        >
                          Lokasi / Alamat Lengkap (Desa, RT/RW, Kec.)
                        </label>
                        <input
                          id="pub-req-location"
                          type="text"
                          required
                          value={reqLocation}
                          onChange={(e) => setReqLocation(e.target.value)}
                          placeholder="Contoh: Desa Purworejo RT 12 RW 03 Kec. Geger, Kab. Madiun"
                          className="w-full min-h-[44px] rounded-xl border border-[#D8CBF5] bg-[#FAF8FF] px-3.5 text-sm text-[#1A1033] focus:bg-white focus:outline-none focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="pub-req-urgency"
                          className="block text-xs font-bold text-[#1A1033] mb-1.5"
                        >
                          Prioritas
                        </label>
                        <select
                          id="pub-req-urgency"
                          value={reqUrgency}
                          onChange={(e) => setReqUrgency(e.target.value as 'normal' | 'prioritas')}
                          className="w-full min-h-[44px] rounded-xl border border-[#D8CBF5] bg-[#FAF8FF] px-3.5 text-sm text-[#1A1033] focus:bg-white focus:outline-none focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15"
                        >
                          <option value="normal">Reguler</option>
                          <option value="prioritas">Prioritas</option>
                        </select>
                      </div>
                    </div>

                    {/* Interactive Google Map Tag / Pin Picker */}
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
                      pinLabel={reqPartnerName.trim() || 'Titik Lokasi Pelanggan MOVE'}
                    />

                    <div>
                      <label
                        htmlFor="pub-req-desc"
                        className="block text-xs font-bold text-[#1A1033] mb-1.5"
                      >
                        Rincian Kebutuhan, Nomor WhatsApp &amp; Jadwal yang Diinginkan
                      </label>
                      <textarea
                        id="pub-req-desc"
                        rows={4}
                        required
                        value={reqDescription}
                        onChange={(e) => setReqDescription(e.target.value)}
                        placeholder={`Jelaskan kondisi/kebutuhan layanan ${selectedReqDept.name}, jumlah unit/peserta, nomor WA aktif, serta hari yang diinginkan.`}
                        className="w-full rounded-xl border border-[#D8CBF5] bg-[#FAF8FF] p-3.5 text-sm text-[#1A1033] focus:bg-white focus:outline-none focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15"
                      />
                    </div>

                    {requestError && (
                      <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                        {requestError}
                      </p>
                    )}

                    <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-[#5D5475] flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-[#6D28D9] shrink-0" />
                        <span>Dikerjakan 2–5 murid + 1 guru pembimbing · 100% Gratis</span>
                      </p>
                      <button
                        type="submit"
                        disabled={submittingRequest}
                        className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#5B21B6] hover:bg-[#4C1D95] disabled:opacity-60 text-white text-sm font-bold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>{submittingRequest ? 'Mengirim...' : 'Kirim Pengajuan Gratis'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
        )}

        {/* MOVE TERDEKAT (#terdekat) */}
        {partnerSchools.length > 0 && (
        <section id="terdekat" className="py-16 sm:py-24 move-lavender-canvas border-t border-[#E2D8F6] scroll-mt-20">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-6">
            <div className="max-w-2xl mb-10">
              <div className="text-xs font-bold tracking-[0.14em] text-[#6D28D9] mb-2.5">
                MOVE Terdekat
              </div>
              <h2 className="text-3xl sm:text-[2.35rem] font-extrabold tracking-[-0.03em] leading-[1.15] text-[#1A1033] mb-3">
                Temukan MOVE di sekitarmu.
              </h2>
              <p className="text-sm sm:text-base text-[#52496B]">
                Sekolah-sekolah lain yang menghadirkan program MOVE.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {partnerSchools.map((school) => {
                const safeWebsite = toSafeHttpUrl(school.website);
                return (
                  <article
                    key={school.id}
                    className="bg-white/95 border border-[#DFD5F5] hover:border-[#7C3AED] rounded-[24px] p-6 flex flex-col justify-between transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-20px_rgba(91,33,182,0.3)]"
                  >
                    <div>
                      <div className="w-16 h-16 rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] p-2 flex items-center justify-center overflow-hidden mb-5">
                        <MoveImage
                          src={school.logo}
                          alt={school.name}
                          className="w-full h-full object-contain"
                          fallbackLabel={school.name}
                        />
                      </div>
                      <h3 className="text-lg font-bold text-[#1A1033] mb-2">{school.name}</h3>
                      <p className="flex items-center gap-2 text-sm text-[#554C6E] mb-1.5">
                        <MapPin className="w-4 h-4 text-[#6D28D9] shrink-0" />
                        <span>{school.location}</span>
                      </p>
                      <p className="flex items-center gap-2 text-sm text-[#554C6E]">
                        <Wrench className="w-4 h-4 text-[#6B6086] shrink-0" />
                        <span>{school.program}</span>
                      </p>
                    </div>

                    {safeWebsite && (
                      <a
                        href={safeWebsite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-6 pt-4 border-t border-[#EFE8FD] inline-flex items-center gap-1.5 text-sm font-bold text-[#5B21B6] hover:text-[#4C1D95] transition-colors"
                      >
                        <span>Kunjungi Website</span>
                        <ArrowRight className="w-4 h-4" />
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        )}
      </main>

      {/* SIGNATURE DEEP ROYAL PURPLE FOOTER */}
      <footer className="bg-[#1B0A3B] text-white border-t border-[#7C3AED]/35">
        <div
          aria-hidden="true"
          className="h-[2.5px] w-full bg-gradient-to-r from-[#5B21B6] via-[#F59E0B] to-[#7C3AED]"
        />
        <div className="max-w-[1160px] mx-auto px-5 sm:px-6 py-11 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center rounded-xl bg-white/95 px-3 py-1.5 shadow-xs mb-3">
              <MoveImage
                src={OFFICIAL_MOVE_ASSETS.logo}
                alt="MOVE SMKN 1 Geger"
                className="h-8 w-auto object-contain"
                fallbackLabel="MOVE"
              />
            </div>
            <p className="text-sm text-[#DDD6FE]">{portalConfig.footerTagline}</p>
          </div>

          <div className="flex flex-col sm:items-end gap-2.5 text-sm text-[#C4B5FD]">
            <span>{portalConfig.footerCopyright}</span>
            <button
              type="button"
              onClick={isAuthenticated ? onEnterApp : onSignIn}
              className="text-xs font-bold text-[#FBBF24] hover:text-[#FDE68A] transition-colors cursor-pointer"
            >
              {isAuthenticated ? 'Masuk ke Aplikasi Manajemen MOVE →' : 'Login Aplikasi Manajemen (move.smkn1geger.sch.id) →'}
            </button>
          </div>
        </div>
      </footer>

      {/* BACK TO TOP BUTTON */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Kembali ke atas"
        className={`fixed right-5 bottom-5 z-30 w-11 h-11 rounded-xl bg-[#5B21B6] hover:bg-[#4C1D95] text-white shadow-lg ring-2 ring-white/25 flex items-center justify-center transition-all cursor-pointer ${
          showBackToTop ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-3 pointer-events-none'
        }`}
      >
        <ArrowUp className="w-5 h-5" />
      </button>

      {/* STORY DETAIL MODAL */}
      {selectedStory && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="move-story-modal-title"
          className="fixed inset-0 z-50 bg-[#14072B]/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedStory(null);
          }}
        >
          <div className="relative bg-white rounded-[28px] w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl border border-[#DFD5F5]">
            <button
              type="button"
              onClick={() => setSelectedStory(null)}
              aria-label="Tutup detail cerita"
              className="sticky top-4 float-right mr-4 mt-4 z-10 w-10 h-10 rounded-xl bg-white/95 border border-[#D8CBF5] hover:border-[#5B21B6] text-[#1A1033] flex items-center justify-center shadow-sm cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="p-6 sm:p-8 pt-6">
              {/* Main Gallery Photo */}
              <div className="rounded-[20px] overflow-hidden bg-[#EFE8FD] aspect-[16/10] w-full mb-3">
                <MoveImage
                  key={activeModalPhoto}
                  src={activeModalPhoto}
                  alt={selectedStory.judul}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Thumbnail Strip */}
              {modalPhotos.length > 1 && (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-2 mb-6">
                  {modalPhotos.map((photo, idx) => (
                    <button
                      key={`${photo}-${idx}`}
                      type="button"
                      onClick={() => setActivePhotoIndex(idx)}
                      className={`w-20 h-14 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                        idx === activePhotoIndex
                          ? 'border-[#6D28D9] ring-2 ring-[#6D28D9]/30'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <MoveImage
                        src={photo}
                        alt={`Dokumentasi ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Header */}
              <div className="text-xs font-bold tracking-[0.14em] text-[#6D28D9] mb-2">
                Kegiatan MOVE SMKN 1 Geger
              </div>
              <h3
                id="move-story-modal-title"
                className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1A1033] leading-snug mb-3"
              >
                {selectedStory.judul}
              </h3>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#5D5475] mb-6">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#6D28D9]" />
                  <span>{selectedStory.lokasi}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#6D28D9]" />
                  <span>{selectedStory.tanggalLabel}</span>
                </span>
              </div>

              {/* Info Grid: Pelanggan / Unit / Layanan / Nilai Layanan Gratis */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
                <div className="bg-[#FAF8FF] border border-[#E5DDF7] rounded-2xl p-4">
                  <div className="text-[11px] font-bold tracking-wider text-[#6B6086] mb-1">
                    Pelanggan / Mitra
                  </div>
                  <div className="text-sm font-bold text-[#1A1033]">{selectedStory.pelanggan}</div>
                </div>
                <div className="bg-[#FAF8FF] border border-[#E5DDF7] rounded-2xl p-4">
                  <div className="text-[11px] font-bold tracking-wider text-[#6B6086] mb-1">
                    Objek / Jurusan
                  </div>
                  <div className="text-sm font-bold text-[#1A1033]">{selectedStory.kendaraan}</div>
                </div>
                <div className="bg-[#FAF8FF] border border-[#E5DDF7] rounded-2xl p-4">
                  <div className="text-[11px] font-bold tracking-wider text-[#6B6086] mb-1">
                    Layanan
                  </div>
                  <div className="text-sm font-bold text-[#1A1033]">{selectedStory.layanan}</div>
                </div>
                <div className="bg-[#EFE8FD] border border-[#D8CBF5] rounded-2xl p-4">
                  <div className="text-[11px] font-bold tracking-wider text-[#5B21B6] mb-1">
                    Biaya Layanan
                  </div>
                  <div className="text-sm font-bold text-[#5B21B6]">
                    Gratis 100%
                    <span className="block text-[11px] font-normal text-[#443B5C] font-mono-num">
                      Setara{' '}
                      {formatRupiah(
                        serviceLocations.find((l) => l.storyId === selectedStory.id)
                          ?.estimatedValueIdr ||
                          DEPARTMENT_ESTIMATED_RATE_IDR[selectedStory.departmentCode || 'TSM'] ||
                          150000
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Per-Location Live Customer Breakdown inside Modal */}
              {(() => {
                const locationCustomers = recordsByStoryId[selectedStory.id] || [];
                if (locationCustomers.length === 0) return null;
                return (
                  <div className="mb-6 bg-[#FAF8FF] border border-[#E5DDF7] rounded-2xl p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <p className="text-xs font-bold tracking-wider text-[#1A1033]">
                        Daftar Pelanggan &amp; Rincian Biaya Gratis di Lokasi Ini ({locationCustomers.length} Unit)
                      </p>
                      <span className="text-xs font-mono-num font-bold text-[#5B21B6]">
                        Total {formatRupiah(locationCustomers.reduce((s, r) => s + r.totalValueIdr, 0))}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-[#DFD5F5] text-[#5B21B6]">
                            <th className="py-2 pr-3 font-semibold">Pelanggan</th>
                            <th className="py-2 pr-3 font-semibold">Motor &amp; Nopol</th>
                            <th className="py-2 pr-3 font-semibold text-center">Titik Cek</th>
                            <th className="py-2 pr-3 font-semibold text-right">Jasa</th>
                            <th className="py-2 pr-3 font-semibold text-right">Part</th>
                            <th className="py-2 font-semibold text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE8FD]">
                          {locationCustomers.map((c) => (
                            <tr key={c.id}>
                              <td className="py-2 pr-3 font-semibold text-[#1A1033] whitespace-nowrap">
                                {c.customerName}
                                <span className="block text-[11px] font-normal text-[#6B6086]">
                                  {c.occupation}
                                </span>
                              </td>
                              <td className="py-2 pr-3 text-[#1A1033] whitespace-nowrap">
                                {c.vehicleType}
                                <span className="block text-[11px] font-mono-num text-[#6B6086]">
                                  {c.plateNumber}
                                </span>
                              </td>
                              <td className="py-2 pr-3 text-center font-mono-num font-semibold">
                                {c.checkpointCount}/6
                              </td>
                              <td className="py-2 pr-3 text-right font-mono-num text-[#443B5C]">
                                {formatRupiah(c.serviceFeeIdr)}
                              </td>
                              <td className="py-2 pr-3 text-right font-mono-num text-[#443B5C]">
                                {formatRupiah(c.partsCostIdr)}
                              </td>
                              <td className="py-2 text-right font-mono-num font-bold text-[#5B21B6]">
                                {formatRupiah(c.totalValueIdr)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              {/* Siswa yang menangani */}
              {selectedStory.siswa.length > 0 && (
                <div className="mb-6">
                  <div className="text-xs font-bold tracking-wider text-[#5B21B6] mb-2.5">
                    Siswa yang menangani
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {selectedStory.siswa.map((student, idx) => {
                      const safeIg = toSafeHttpUrl(student.instagram);
                      return safeIg ? (
                        <a
                          key={`${student.nama}-${idx}`}
                          href={safeIg}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EFE8FD] border border-[#D8CBF5] text-[#4C1D95] hover:bg-[#E4D9FA] text-xs font-bold transition-colors"
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>{student.nama}</span>
                          <ExternalLink className="w-3 h-3 opacity-75" />
                        </a>
                      ) : (
                        <span
                          key={`${student.nama}-${idx}`}
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF8FF] border border-[#E5DDF7] text-[#1A1033] text-xs font-bold"
                        >
                          <User className="w-3.5 h-3.5 text-[#6D28D9]" />
                          <span>{student.nama}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Formatted Description */}
              {parsedDescription.length > 0 && (
                <div className="bg-[#FAF8FF] border border-[#E5DDF7] rounded-2xl p-5 sm:p-6 space-y-2.5 mb-7">
                  {parsedDescription.map((block, idx) => {
                    if (block.type === 'heading') {
                      return (
                        <h4
                          key={idx}
                          className={`text-xs font-extrabold tracking-wider text-[#5B21B6] ${
                            idx > 0 ? 'pt-3' : ''
                          }`}
                        >
                          {block.content}
                        </h4>
                      );
                    }
                    if (block.type === 'bullet') {
                      return (
                        <p key={idx} className="text-sm text-[#352C4F] leading-relaxed pl-4 relative">
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-2 w-1.5 h-1.5 rounded-full bg-[#6D28D9]"
                          />
                          {block.content}
                        </p>
                      );
                    }
                    return (
                      <p key={idx} className="text-sm text-[#352C4F] leading-relaxed">
                        {block.content}
                      </p>
                    );
                  })}
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#ECE5F9]">
                {selectedStory.latitude !== null && selectedStory.longitude !== null ? (
                  <a
                    href={`https://www.google.com/maps?q=${selectedStory.latitude},${selectedStory.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-bold transition-colors"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>Buka Lokasi</span>
                  </a>
                ) : (
                  <div />
                )}

                <button
                  type="button"
                  onClick={() => setSelectedStory(null)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#D8CBF5] hover:border-[#5B21B6] text-[#1A1033] text-sm font-semibold transition-colors cursor-pointer"
                >
                  Tutup Detail
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

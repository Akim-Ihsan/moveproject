import {
  OFFICIAL_MOVE_ASSETS,
  OFFICIAL_MOVE_SCHOOLS,
  OFFICIAL_MOVE_STORIES,
  REAL_TSM_CUSTOMER_RECORDS,
} from './officialMoveFront';
import type {
  EditableMoveStage,
  EditablePartnerSchool,
  FieldServiceRecord,
  PortalConfig,
} from '../types/move';

export const DEFAULT_MOVE_STAGES: EditableMoveStage[] = [
  {
    order: '01',
    title: 'Investigation',
    indonesianTitle: 'Investigasi & Observasi',
    shortDesc:
      'Siswa turun ke lapangan untuk memetakan masalah nyata, kebutuhan warga, dan kondisi awal mitra.',
    focus:
      'Melakukan survei lokasi, wawancara mitra desa atau UMKM, identifikasi kondisi teknis awal, serta menyusun rencana solusi sesuai kompetensi 5 jurusan (TSM, TKJ, AK, PS, dan MP).',
    deliverable:
      'Proposal proyek kelompok (2–5 murid), foto lapangan bertag Investigation + logo MOVE, analisis kebutuhan mitra, dan indikator keberhasilan.',
    verification:
      'Guru pembimbing menelaah kelayakan teknis, keselamatan kerja (K3), dan kesesuaian kurikulum sebelum proyek dijalankan.',
  },
  {
    order: '02',
    title: 'Action',
    indonesianTitle: 'Aksi Layanan Vokasi',
    shortDesc:
      'Pelaksanaan pelayanan gratis langsung kepada masyarakat sesuai standar operasional kerja dan bimbingan guru.',
    focus:
      'Menjalankan praktik pembelajaran secara langsung di tengah masyarakat—seperti tune-up sepeda motor, optimalisasi jaringan, pendampingan pembukuan UMKM, literasi keuangan syariah, hingga digitalisasi arsip desa.',
    deliverable:
      'Jurnal aktivitas harian, foto dokumentasi bertag Action + logo MOVE, pencatatan kendala beserta solusi, serta jumlah penerima manfaat.',
    verification:
      'Guru pembimbing memantau progres di lapangan, memeriksa kualitas pengerjaan, dan mengesahkan dokumentasi untuk publikasi.',
  },
  {
    order: '03',
    title: 'Reflection',
    indonesianTitle: 'Refleksi Pembelajaran',
    shortDesc:
      'Murid mengevaluasi proses kerja kelompok, kompetensi keahlian yang diterapkan, serta nilai empati sosial.',
    focus:
      'Meninjau kembali keberhasilan maupun kendala teknis di lapangan, menilai kontribusi masing-masing anggota tim, dan merumuskan perbaikan prosedur layanan.',
    deliverable:
      'Catatan refleksi individu, foto dokumentasi bertag Reflection + logo MOVE, evaluasi diri, serta rencana tindak lanjut kualitas layanan.',
    verification:
      'Guru pembimbing memberikan umpan balik reflektif dan menilai aspek karakter, komunikasi, kolaborasi, serta sikap kerja siswa.',
  },
  {
    order: '04',
    title: 'Demonstration',
    indonesianTitle: 'Demonstrasi & Dampak',
    shortDesc:
      'Penyerahan hasil layanan teruji kepada warga, publikasi dampak, dan penyusunan portofolio kompetensi.',
    focus:
      'Mempresentasikan hasil proyek di hadapan guru dan masyarakat, mempublikasikan statistik manfaat gratis ke portal MOVE, serta menerbitkan sertifikat kontribusi.',
    deliverable:
      'Foto penyerahan bertag Demonstration + logo MOVE, laporan akhir terverifikasi, umpan balik mitra, dan portofolio PDF siswa.',
    verification:
      'Guru pembimbing dan pimpinan sekolah mengesahkan proyek untuk tayang di portal publik serta mengunci nilai rubrik akhir.',
  },
];

export const DEFAULT_PARTNER_SCHOOLS: EditablePartnerSchool[] = OFFICIAL_MOVE_SCHOOLS.map(
  (s) => ({
    id: s.id,
    name: s.name,
    location: s.location,
    program: s.program,
    logo: s.logo,
    website: s.website,
  })
);

export const DEFAULT_PORTAL_CONFIG: PortalConfig = {
  id: 'public_home',
  heroEyebrow: 'Melayani Komunitas Via Edukasi',
  heroLine1: 'Belajar.',
  heroLine2: 'Melayani.',
  heroLine3: 'Berdampak.',
  heroDescription:
    'MOVE memindahkan praktik pembelajaran siswa SMKN 1 Geger langsung ke tengah masyarakat secara 100% gratis. Dikerjakan berkelompok oleh 2–5 murid bersama 1 guru pembimbing dengan dampak yang tercatat transparan.',
  heroBadge: 'Murid • Kompetensi • Masyarakat',
  heroImage: OFFICIAL_MOVE_ASSETS.hero,
  aboutHeading: 'Kompetensi untuk turun langsung ke masyarakat.',
  aboutParagraph1:
    'MOVE (Melayani kOmunitas Via Edukasi) memindahkan praktik kejuruan siswa SMKN 1 Geger langsung ke tengah masyarakat secara 100% gratis. Lintas 5 kompetensi keahlian (TSM, TKJ, Akuntansi, Perbankan Syariah, dan Manajemen Perkantoran), murid bekerja dalam kelompok 2–5 siswa bersama 1 guru pembimbing untuk menyelesaikan kebutuhan nyata warga, desa, dan UMKM.',
  aboutParagraph2:
    'Meski seluruh layanan diberikan tanpa biaya, setiap titik lokasi, jumlah murid terlibat, penerima manfaat, hingga estimasi nilai manfaat setara biaya komersial dicatat secara transparan dan terverifikasi melalui 4 tahapan wajib MOVE.',
  aboutQuote:
    'Setiap service bukan hanya tentang memperbaiki kendaraan, tetapi tentang belajar memberi solusi.',
  aboutImage: OFFICIAL_MOVE_ASSETS.tentang,
  hubName: 'SMK Negeri 1 Geger',
  hubShortLabel: 'SMKN 1 GEGER',
  hubBadgeLabel: 'Pusat MOVE',
  hubAddress: 'Jl. Raya Nglandung, Kec. Geger, Kab. Madiun, Jawa Timur',
  hubLat: -7.696375,
  hubLng: 111.517137,
  activeDepartments: ['TSM'],
  stagesJson: JSON.stringify(DEFAULT_MOVE_STAGES),
  partnerSchoolsJson: JSON.stringify(DEFAULT_PARTNER_SCHOOLS),
  footerTagline: 'Melayani kOmunitas Via Edukasi',
  footerCopyright: '© 2026 • Team IT x TSM SMKN 1 Geger',
  allowPublicRequests: true,
  serviceRecordsSeeded: false,
};

export interface VillageCoordPreset {
  label: string;
  address: string;
  villageShort: string;
  lat: number;
  lng: number;
}

export const MADIUN_VILLAGE_PRESETS: VillageCoordPreset[] = [
  {
    label: 'Desa Uteran, Kec. Geger',
    address: 'Desa Uteran Kec. Geger Kab. Madiun Jawa Timur',
    villageShort: 'Desa Uteran, Kec. Geger',
    lat: -7.699859,
    lng: 111.526718,
  },
  {
    label: 'Desa Purworejo, Kec. Geger',
    address: 'Desa Purworejo Kec. Geger Kab. Madiun Jawa Timur',
    villageShort: 'Desa Purworejo, Kec. Geger',
    lat: -7.72836,
    lng: 111.540985,
  },
  {
    label: 'Desa Nglandung / SMKN 1 Geger',
    address: 'Desa Nglandung Kec. Geger Kab. Madiun Jawa Timur',
    villageShort: 'Desa Nglandung, Kec. Geger',
    lat: -7.696375,
    lng: 111.517137,
  },
  {
    label: 'Desa Geger, Kec. Geger',
    address: 'Desa Geger Kec. Geger Kab. Madiun Jawa Timur',
    villageShort: 'Desa Geger, Kec. Geger',
    lat: -7.6915,
    lng: 111.5245,
  },
  {
    label: 'Desa Jatisari, Kec. Geger',
    address: 'Desa Jatisari Kec. Geger Kab. Madiun Jawa Timur',
    villageShort: 'Desa Jatisari, Kec. Geger',
    lat: -7.6845,
    lng: 111.515,
  },
  {
    label: 'Desa Pagotan, Kec. Geger',
    address: 'Desa Pagotan Kec. Geger Kab. Madiun Jawa Timur',
    villageShort: 'Desa Pagotan, Kec. Geger',
    lat: -7.6758,
    lng: 111.5241,
  },
  {
    label: 'Desa Bodag, Kec. Kare',
    address: 'Desa Bodag Kec. Kare Kab. Madiun Jawa Timur',
    villageShort: 'Desa Bodag, Kec. Kare',
    lat: -7.72109,
    lng: 111.612305,
  },
  {
    label: 'Desa Ketawang, Kec. Dolopo',
    address: 'Desa Ketawang Kec. Dolopo Kab. Madiun Jawa Timur',
    villageShort: 'Desa Ketawang, Kec. Dolopo',
    lat: -7.756938,
    lng: 111.516983,
  },
  {
    label: 'Desa Bangunsari, Kec. Dolopo',
    address: 'Desa Bangunsari Kec. Dolopo Kab. Madiun Jawa Timur',
    villageShort: 'Desa Bangunsari, Kec. Dolopo',
    lat: -7.745116,
    lng: 111.525634,
  },
  {
    label: 'Desa Sukorejo, Kec. Kebonsari',
    address: 'Desa Sukorejo Kec. Kebonsari Kab. Madiun Jawa Timur',
    villageShort: 'Desa Sukorejo, Kec. Kebonsari',
    lat: -7.770728,
    lng: 111.488875,
  },
  {
    label: 'Desa Banjarsari Kulon, Kec. Dagangan',
    address: 'Desa Banjarsari Kulon Kec. Dagangan Kab. Madiun Jawa Timur',
    villageShort: 'Desa Banjarsari Kulon, Kec. Dagangan',
    lat: -7.68558,
    lng: 111.602434,
  },
  {
    label: 'Desa Dagangan, Kec. Dagangan',
    address: 'Desa Dagangan Kec. Dagangan Kab. Madiun Jawa Timur',
    villageShort: 'Desa Dagangan, Kec. Dagangan',
    lat: -7.706764,
    lng: 111.556504,
  },
  {
    label: 'Desa Segulung, Kec. Dagangan',
    address: 'Desa Segulung Kec. Dagangan Kab. Madiun Jawa Timur',
    villageShort: 'Desa Segulung, Kec. Dagangan',
    lat: -7.76394,
    lng: 111.628259,
  },
];

export function parsePortalStages(config: PortalConfig): EditableMoveStage[] {
  try {
    const parsed = JSON.parse(config.stagesJson) as EditableMoveStage[];
    if (Array.isArray(parsed) && parsed.length === 4) {
      return parsed.map((s, idx) => ({
        order: s.order || DEFAULT_MOVE_STAGES[idx].order,
        title: s.title || DEFAULT_MOVE_STAGES[idx].title,
        indonesianTitle: s.indonesianTitle || DEFAULT_MOVE_STAGES[idx].indonesianTitle,
        shortDesc: s.shortDesc || DEFAULT_MOVE_STAGES[idx].shortDesc,
        focus: s.focus || DEFAULT_MOVE_STAGES[idx].focus,
        deliverable: s.deliverable || DEFAULT_MOVE_STAGES[idx].deliverable,
        verification: s.verification || DEFAULT_MOVE_STAGES[idx].verification,
      }));
    }
  } catch {
    // Fallback to default
  }
  return DEFAULT_MOVE_STAGES;
}

export function parsePartnerSchools(config: PortalConfig): EditablePartnerSchool[] {
  try {
    const parsed = JSON.parse(config.partnerSchoolsJson) as EditablePartnerSchool[];
    if (Array.isArray(parsed)) {
      return parsed.filter((s) => s && typeof s.name === 'string' && s.name.trim().length > 0);
    }
  } catch {
    // Fallback to default
  }
  return DEFAULT_PARTNER_SCHOOLS;
}

export function formatIndonesianDateLabel(dateIso: string): string {
  if (!dateIso) return 'Terjadwal';
  const parsed = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateIso;
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${days[parsed.getDay()]}, ${String(parsed.getDate()).padStart(2, '0')} ${months[parsed.getMonth()]} ${parsed.getFullYear()}`;
}

function parseIndonesianDateLabelToIso(label: string): string {
  const monthMap: Record<string, string> = {
    jan: '01',
    feb: '02',
    mar: '03',
    apr: '04',
    mei: '05',
    jun: '06',
    jul: '07',
    agu: '08',
    sep: '09',
    okt: '10',
    nov: '11',
    des: '12',
  };
  const match = label.match(/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/);
  if (!match) return '2026-09-21';
  const day = match[1].padStart(2, '0');
  const month = monthMap[match[2].toLowerCase()] || '09';
  return `${match[3]}-${month}-${day}`;
}

export function buildBaselineFieldServiceRecords(): FieldServiceRecord[] {
  const storyPhotoById: Record<string, string> = {};
  for (const st of OFFICIAL_MOVE_STORIES) {
    storyPhotoById[st.id] = st.fotoUtama;
  }

  return REAL_TSM_CUSTOMER_RECORDS.map((r) => ({
    id: r.id,
    departmentCode: 'TSM',
    groupNumber: r.groupNumber,
    groupLabel: r.groupLabel,
    students: [...r.students],
    dateIso: parseIndonesianDateLabelToIso(r.dateLabel),
    dateLabel: r.dateLabel,
    customerName: r.customerName,
    occupation: r.occupation,
    vehicleType: r.vehicleType,
    plateNumber: r.plateNumber,
    serviceSummary: r.serviceType,
    address: r.address,
    villageShort: r.villageShort,
    latitude: r.latitude,
    longitude: r.longitude,
    checkpointCount: r.checkpointCount,
    serviceFeeIdr: r.serviceFeeIdr,
    partsCostIdr: r.partsCostIdr,
    totalValueIdr: r.totalValueIdr,
    storyId: r.storyId,
    photoUrl: storyPhotoById[r.storyId] || OFFICIAL_MOVE_ASSETS.hero,
    notes: r.serviceType,
    published: true,
    createdBy: 'system',
  }));
}

export function compressPhotoFileToDataUrl(file: File, maxWidth = 880): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let quality = 0.78;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 180000 && quality > 0.35) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

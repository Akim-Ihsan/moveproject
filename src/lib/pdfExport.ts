import { jsPDF } from 'jspdf';
import type { MoveProject, ProjectAssessment, UserProfile } from '../types/move';

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportRowsToCsv(filename: string, headers: string[], rows: Array<Array<string | number | boolean>>) {
  const escapeCell = (val: string | number | boolean) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvBody = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\r\n');
  // UTF-8 BOM for clean Microsoft Excel compatibility in Indonesia
  downloadTextFile(filename, `\uFEFF${csvBody}`, 'text/csv;charset=utf-8;');
}

export function exportStudentPortfolioPdf(
  student: UserProfile,
  projects: MoveProject[],
  assessments: ProjectAssessment[]
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Royal Purple Institutional Header Band
  doc.setFillColor(91, 33, 182);
  doc.rect(0, 0, 210, 36, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('PORTOFOLIO DIGITAL MOVE', 16, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('SMK Negeri 1 Geger, Kabupaten Madiun — Belajar. Melayani. Berdampak.', 16, 22);
  doc.setFontSize(8.5);
  doc.text(`Diterbitkan: ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}`, 16, 29);

  // Student Identity Block
  doc.setTextColor(23, 19, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Identitas Peserta Didik', 16, 48);

  doc.setDrawColor(226, 222, 240);
  doc.line(16, 51, 194, 51);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Nama Lengkap      : ${student.displayName}`, 16, 59);
  doc.text(`NIS / ID          : ${student.nisNip || '-'}`, 16, 65);
  doc.text(`Kompetensi        : ${student.departmentCode}`, 16, 71);
  doc.text(`Kelas             : ${student.className}`, 16, 77);

  // Assessment Summary
  let y = 90;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Rekam Jejak Asesmen Kompetensi (Skala 1.00 – 4.00)', 16, y);
  doc.line(16, y + 3, 194, y + 3);
  y += 11;

  if (assessments.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.text('Belum terdapat catatan asesmen terverifikasi.', 16, y);
    y += 10;
  } else {
    for (const ass of assessments) {
      if (y > 250) {
        doc.addPage();
        y = 20;
      }
      doc.setFillColor(248, 247, 252);
      doc.roundedRect(16, y - 5, 178, 30, 2, 2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(91, 33, 182);
      doc.text(`${ass.projectTitle.slice(0, 74)}`, 20, y + 1);
      doc.setTextColor(23, 19, 38);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(
        `Hard Skill: ${ass.hardAvg.toFixed(2)}  |  Soft Skill: ${ass.softAvg.toFixed(2)}  |  Reflective: ${ass.reflectiveAvg.toFixed(2)}  |  Nilai Akhir: ${ass.finalScore.toFixed(2)} (${ass.predicate})`,
        20,
        y + 8
      );
      doc.text(`Penilai: ${ass.assessorName}  |  Kode Sertifikat: ${ass.certificateCode}`, 20, y + 14);
      const wrappedNote = doc.splitTextToSize(`Catatan: ${ass.notes || '-'}`, 168);
      doc.text(wrappedNote.slice(0, 2), 20, y + 20);
      y += 35;
    }
  }

  // Projects List
  if (y > 235) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(23, 19, 38);
  doc.text('Daftar Proyek Pelayanan Masyarakat MOVE', 16, y);
  doc.line(16, y + 3, 194, y + 3);
  y += 10;

  for (const proj of projects.slice(0, 8)) {
    if (y > 268) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(`${proj.projectNumber} — ${proj.title.slice(0, 75)}`, 16, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(90, 84, 110);
    doc.text(
      `Mitra: ${proj.partnerName} | Lokasi: ${proj.location} | Penerima Manfaat: ${proj.beneficiariesCount} | Status: ${proj.status.toUpperCase()}`,
      16,
      y + 5
    );
    doc.setTextColor(23, 19, 38);
    y += 12;
  }

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(120, 115, 138);
  doc.text('Dokumen resmi dihasilkan oleh Platform MOVE SMKN 1 Geger — move.smkn1geger.sch.id', 16, 287);

  doc.save(`Portofolio-MOVE-${student.displayName.replace(/\s+/g, '_')}.pdf`);
}

export function exportCertificatePdf(assessment: ProjectAssessment) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  // Outer Frame
  doc.setFillColor(248, 247, 252);
  doc.rect(0, 0, 297, 210, 'F');
  doc.setDrawColor(91, 33, 182);
  doc.setLineWidth(2.2);
  doc.rect(10, 10, 277, 190);
  doc.setDrawColor(196, 181, 253);
  doc.setLineWidth(0.7);
  doc.rect(14, 14, 269, 182);

  // Header
  doc.setTextColor(91, 33, 182);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('PEMERINTAH PROVINSI JAWA TIMUR — SMK NEGERI 1 GEGER KABUPATEN MADIUN', 148.5, 32, { align: 'center' });

  doc.setFontSize(28);
  doc.text('SERTIFIKAT KOMPETENSI MOVE', 148.5, 48, { align: 'center' });

  doc.setTextColor(90, 84, 110);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Nomor Sertifikat: ${assessment.certificateCode}`, 148.5, 57, { align: 'center' });

  doc.setTextColor(23, 19, 38);
  doc.setFontSize(12);
  doc.text('Diberikan dengan bangga kepada:', 148.5, 74, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(76, 29, 149);
  doc.text(assessment.studentName, 148.5, 89, { align: 'center' });

  doc.setTextColor(55, 48, 76);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`NIS: ${assessment.nis || '-'}  •  Kompetensi Keahlian: ${assessment.departmentCode}`, 148.5, 98, { align: 'center' });

  const bodyLines = doc.splitTextToSize(
    `Telah menyelesaikan program Community Service Based Vocational Learning (MOVE) pada proyek "${assessment.projectTitle}" dengan capaian kompetensi akhir ${assessment.finalScore.toFixed(2)} / 4.00 — Predikat: ${assessment.predicate}.`,
    210
  );
  doc.setFontSize(12);
  doc.setTextColor(23, 19, 38);
  doc.text(bodyLines, 148.5, 114, { align: 'center' });

  // Score Summary Box
  doc.setFillColor(243, 239, 253);
  doc.roundedRect(58, 132, 181, 18, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(91, 33, 182);
  doc.text(
    `Hard Skill: ${assessment.hardAvg.toFixed(2)}     |     Soft Skill: ${assessment.softAvg.toFixed(2)}     |     Reflective Learning: ${assessment.reflectiveAvg.toFixed(2)}`,
    148.5,
    143,
    { align: 'center' }
  );

  // Signatures
  doc.setTextColor(23, 19, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Mengetahui,', 65, 164, { align: 'center' });
  doc.text('Kepala SMK Negeri 1 Geger', 65, 170, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text('Kepala Sekolah SMKN 1 Geger', 65, 186, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.text(`Madiun, ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}`, 232, 164, { align: 'center' });
  doc.text('Guru Pembimbing & Penilai', 232, 170, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(assessment.assessorName, 232, 186, { align: 'center' });

  doc.save(`Sertifikat-${assessment.certificateCode}.pdf`);
}

export function exportExecutiveReportPdf(projects: MoveProject[]) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const verified = projects.filter((p) => p.status === 'verified' || p.status === 'published');
  const totalBeneficiaries = verified.reduce((s, p) => s + p.beneficiariesCount, 0);
  const totalServices = verified.reduce((s, p) => s + p.servicesCount, 0);
  const totalProducts = verified.reduce((s, p) => s + p.productsCount, 0);
  const avgSatisfaction =
    verified.length > 0
      ? verified.reduce((s, p) => s + p.satisfactionScore, 0) / verified.length
      : 0;

  doc.setFillColor(91, 33, 182);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('LAPORAN EKSEKUTIF & DAMPAK MASYARAKAT', 16, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('MOVE SMKN 1 Geger — Hanya Menghitung Kegiatan Terverifikasi', 16, 23);

  doc.setTextColor(23, 19, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Ringkasan Kinerja Terverifikasi', 16, 46);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Total Proyek Terdaftar          : ${projects.length}`, 16, 54);
  doc.text(`Proyek Terverifikasi/Publikasi  : ${verified.length}`, 16, 60);
  doc.text(`Total Penerima Manfaat          : ${totalBeneficiaries} warga`, 16, 66);
  doc.text(`Total Layanan & Produk          : ${totalServices} layanan / ${totalProducts} produk`, 16, 72);
  doc.text(`Rata-rata Kepuasan Masyarakat   : ${avgSatisfaction.toFixed(2)} / 5.00`, 16, 78);

  let y = 94;
  doc.setFont('helvetica', 'bold');
  doc.text('Rincian Proyek MOVE', 16, y);
  doc.line(16, y + 2, 194, y + 2);
  y += 10;

  for (const p of projects) {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(`${p.projectNumber} (${p.departmentCode}) — ${p.title.slice(0, 68)}`, 16, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `Status: ${p.status.toUpperCase()} | Mitra: ${p.partnerName} | Manfaat: ${p.beneficiariesCount} | Kepuasan: ${p.satisfactionScore.toFixed(1)}`,
      16,
      y + 5
    );
    y += 12;
  }

  doc.save(`Laporan-Eksekutif-MOVE-SMKN1Geger-${new Date().toISOString().slice(0, 10)}.pdf`);
}

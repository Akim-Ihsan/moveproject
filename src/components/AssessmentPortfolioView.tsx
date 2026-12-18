import React, { useEffect, useState } from 'react';
import { Award, Download, FileCheck2, GraduationCap } from 'lucide-react';
import {
  RUBRIC_SCALE_LABELS,
  UserRole,
  scoreToPredicate,
  type MoveProject,
  type ProjectAssessment,
  type ProjectMember,
  type UserProfile,
} from '../types/move';
import {
  fetchProjectDetails,
  fetchStudentPortfolioAssessments,
  saveIndividualAssessment,
} from '../lib/moveService';
import { getRolePermissions } from '../lib/rbac';
import { exportCertificatePdf, exportStudentPortfolioPdf } from '../lib/pdfExport';

interface AssessmentPortfolioViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  projects: MoveProject[];
  onNotify: (msg: string) => void;
}

const HARD_CRITERIA = [
  { key: 'hardTechnical', label: 'Kompetensi Teknis Keahlian' },
  { key: 'hardTools', label: 'Penggunaan Alat & K3' },
  { key: 'hardQuality', label: 'Kualitas Hasil Produk / Jasa' },
  { key: 'hardProblemSolving', label: 'Pemecahan Masalah Lapangan' },
] as const;

const SOFT_CRITERIA = [
  { key: 'softCommunication', label: 'Komunikasi dengan Mitra' },
  { key: 'softTeamwork', label: 'Kerja Sama Tim' },
  { key: 'softDiscipline', label: 'Kedisiplinan' },
  { key: 'softResponsibility', label: 'Tanggung Jawab' },
  { key: 'softCreativity', label: 'Kreativitas Solusi' },
  { key: 'softInitiative', label: 'Inisiatif' },
  { key: 'softEthics', label: 'Etika Pelayanan Masyarakat' },
] as const;

const REFLECTIVE_CRITERIA = [
  { key: 'refReflection', label: 'Kedalaman Refleksi Pribadi' },
  { key: 'refSelfEval', label: 'Objektivitas Evaluasi Diri' },
  { key: 'refComprehension', label: 'Pemahaman Pengalaman Lapangan' },
  { key: 'refImprovement', label: 'Rencana Perbaikan Berkelanjutan' },
] as const;

export function AssessmentPortfolioView({
  profile,
  effectiveRole,
  projects,
  onNotify,
}: AssessmentPortfolioViewProps) {
  const perms = getRolePermissions(effectiveRole);
  const canGrade = perms.canGradeAssessment;

  const [tab, setTab] = useState<'portfolio' | 'rubric'>(canGrade ? 'rubric' : 'portfolio');

  useEffect(() => {
    setTab(canGrade ? 'rubric' : 'portfolio');
  }, [canGrade, effectiveRole]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?.id || '');
  const [projectMembers, setProjectMembers] = useState<ProjectMember[]>([]);
  const [assessments, setAssessments] = useState<ProjectAssessment[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Target individual student
  const [studentUid, setStudentUid] = useState(profile.uid);
  const [studentName, setStudentName] = useState(profile.displayName);
  const [studentNis, setStudentNis] = useState(profile.nisNip || '2410881');

  // 15 rubric scores (1..4)
  const [scores, setScores] = useState<Record<string, number>>({
    hardTechnical: 3,
    hardTools: 3,
    hardQuality: 4,
    hardProblemSolving: 3,
    softCommunication: 4,
    softTeamwork: 4,
    softDiscipline: 3,
    softResponsibility: 4,
    softCreativity: 3,
    softInitiative: 3,
    softEthics: 4,
    refReflection: 3,
    refSelfEval: 3,
    refComprehension: 4,
    refImprovement: 3,
  });
  const [notes, setNotes] = useState('');

  const hardAvg =
    (scores.hardTechnical + scores.hardTools + scores.hardQuality + scores.hardProblemSolving) / 4;
  const softAvg =
    (scores.softCommunication +
      scores.softTeamwork +
      scores.softDiscipline +
      scores.softResponsibility +
      scores.softCreativity +
      scores.softInitiative +
      scores.softEthics) /
    7;
  const reflectiveAvg =
    (scores.refReflection + scores.refSelfEval + scores.refComprehension + scores.refImprovement) / 4;
  const finalScore = hardAvg * 0.4 + softAvg * 0.35 + reflectiveAvg * 0.25;
  const predicate = scoreToPredicate(finalScore);

  const loadPortfolio = async () => {
    setLoading(true);
    try {
      const list = await fetchStudentPortfolioAssessments(projects, profile.uid, canGrade);
      setAssessments(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
    void loadPortfolio();
  }, [projects.length, effectiveRole]);

  useEffect(() => {
    if (!selectedProjectId) return;
    const proj = projects.find((p) => p.id === selectedProjectId);
    void fetchProjectDetails(selectedProjectId, profile, proj).then((res) => {
      setProjectMembers(res.members);
      if (res.members.length > 0) {
        setStudentUid(res.members[0].uid);
        setStudentName(res.members[0].name);
        setStudentNis(res.members[0].nis);
      }
    });
  }, [selectedProjectId]);

  const handleSubmitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    const proj = projects.find((p) => p.id === selectedProjectId);
    if (!proj) return;
    setSaving(true);
    try {
      await saveIndividualAssessment(
        profile,
        proj,
        { uid: studentUid, name: studentName, nis: studentNis },
        {
          hardTechnical: scores.hardTechnical,
          hardTools: scores.hardTools,
          hardQuality: scores.hardQuality,
          hardProblemSolving: scores.hardProblemSolving,
          softCommunication: scores.softCommunication,
          softTeamwork: scores.softTeamwork,
          softDiscipline: scores.softDiscipline,
          softResponsibility: scores.softResponsibility,
          softCreativity: scores.softCreativity,
          softInitiative: scores.softInitiative,
          softEthics: scores.softEthics,
          refReflection: scores.refReflection,
          refSelfEval: scores.refSelfEval,
          refComprehension: scores.refComprehension,
          refImprovement: scores.refImprovement,
          notes,
        }
      );
      await loadPortfolio();
      onNotify(`Asesmen individual untuk ${studentName} berhasil disimpan (${finalScore.toFixed(2)}).`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5B21B6] mb-1">
            Asesmen Kompetensi &amp; Portofolio Digital
          </p>
          <h1 className="text-2xl font-bold text-[#171326] tracking-tight">
            Rubrik 3 Dimensi &amp; Sertifikat MOVE
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFEBF8] rounded-xl self-start sm:self-auto">
          {canGrade && (
            <button
              type="button"
              onClick={() => setTab('rubric')}
              className={`min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'rubric' ? 'bg-white text-[#171326] shadow-sm' : 'text-[#57506B]'
              }`}
            >
              Input Rubrik Individual
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('portfolio')}
            className={`min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'portfolio' ? 'bg-white text-[#171326] shadow-sm' : 'text-[#57506B]'
            }`}
          >
            Portofolio &amp; Sertifikat ({assessments.length})
          </button>
        </div>
      </div>

      {/* TAB: RUBRIC ASSESSMENT */}
      {tab === 'rubric' && canGrade && (
        <form onSubmit={handleSubmitAssessment} className="space-y-6">
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-5 mb-5 border-b border-[#F1EEF9]">
              <div>
                <h2 className="text-base font-bold text-[#171326]">
                  Target Penilaian Individual Siswa
                </h2>
                <p className="text-xs text-[#57506B]">
                  Nilai setiap peserta didik dinilai secara mandiri berdasarkan kontribusi dan refleksi — tidak otomatis disamakan dengan nilai kelompok.
                </p>
              </div>
              <div className="text-right font-mono-num">
                <p className="text-xs text-[#57506B]">Skor Akhir Terbobot</p>
                <p className="text-xl font-extrabold text-[#5B21B6]">
                  {finalScore.toFixed(2)} / 4.00 · {predicate}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">Proyek MOVE</label>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectNumber} — {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">
                  Pilih Anggota Kelompok (Individual)
                </label>
                {projectMembers.length > 0 ? (
                  <select
                    value={studentUid}
                    onChange={(e) => {
                      const m = projectMembers.find((item) => item.uid === e.target.value);
                      if (m) {
                        setStudentUid(m.uid);
                        setStudentName(m.name);
                        setStudentNis(m.nis);
                      }
                    }}
                    className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
                  >
                    {projectMembers.map((m) => (
                      <option key={m.id} value={m.uid}>
                        {m.name} ({m.roleInTeam})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#171326] mb-1">NIS Peserta Didik</label>
                <input
                  type="text"
                  value={studentNis}
                  onChange={(e) => setStudentNis(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
                />
              </div>
            </div>
          </div>

          {/* 3 Dimension Rubric Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[
              { title: 'Hard Skill (Bobot 40%)', avg: hardAvg, list: HARD_CRITERIA },
              { title: 'Soft Skill (Bobot 35%)', avg: softAvg, list: SOFT_CRITERIA },
              { title: 'Reflective Learning (Bobot 25%)', avg: reflectiveAvg, list: REFLECTIVE_CRITERIA },
            ].map((dim) => (
              <div key={dim.title} className="bg-white border border-[#E8E4F3] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#F1EEF9]">
                  <h3 className="text-sm font-bold text-[#171326]">{dim.title}</h3>
                  <span className="font-mono-num text-sm font-bold text-[#5B21B6]">
                    {dim.avg.toFixed(2)}
                  </span>
                </div>

                <div className="space-y-3.5">
                  {dim.list.map((crit) => {
                    const val = scores[crit.key];
                    return (
                      <div key={crit.key}>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-medium text-[#171326]">{crit.label}</span>
                          <span className="text-[#57506B]">
                            {val} · {RUBRIC_SCALE_LABELS[val]}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[1, 2, 3, 4].map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => setScores((prev) => ({ ...prev, [crit.key]: num }))}
                              className={`min-h-[38px] text-xs font-mono-num font-semibold rounded-lg border transition-colors cursor-pointer ${
                                val === num
                                  ? 'bg-[#5B21B6] border-[#5B21B6] text-white'
                                  : 'bg-[#FAF9FE] border-[#E8E4F3] text-[#57506B] hover:border-[#5B21B6]'
                              }`}
                            >
                              {num}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1.5">
                Catatan Kualitatif Guru Pembimbing (Tampil di Portofolio PDF)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tuliskan apresiasi capaian teknis, sikap pelayanan, dan saran pengembangan siswa..."
                className="w-full rounded-xl border border-[#DCD6EE] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#5B21B6]"
              />
            </div>
            <button
              type="submit"
              disabled={saving || projects.length === 0}
              className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl cursor-pointer disabled:opacity-50"
            >
              <FileCheck2 className="w-4 h-4" />
              <span>{saving ? 'Menyimpan Nilai...' : 'Simpan Asesmen Individual & Terbitkan Kode Sertifikat'}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB: DIGITAL PORTFOLIO & PDF CERTIFICATES */}
      {tab === 'portfolio' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#F3EFFD] text-[#5B21B6] flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#171326]">{profile.displayName}</h2>
                <p className="text-xs text-[#57506B]">
                  {profile.departmentCode} · {profile.className} · ID/NIS {profile.nisNip || '-'}
                </p>
                <p className="text-xs text-[#6B6380] mt-1">
                  Portofolio resmi MOVE memuat proyek terverifikasi, kontribusi individual, skor 3 dimensi, dan sertifikat.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => exportStudentPortfolioPdf(profile, projects, assessments)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Portofolio PDF</span>
            </button>
          </div>

          {loading ? (
            <div className="bg-white border border-[#E8E4F3] rounded-2xl p-10 text-center text-sm text-[#57506B]">
              Memuat catatan asesmen &amp; sertifikat...
            </div>
          ) : assessments.length === 0 ? (
            <div className="bg-white border border-[#E8E4F3] rounded-2xl p-10 text-center text-sm text-[#57506B]">
              Belum ada hasil asesmen individual. Guru pembimbing dapat mengisi penilaian rubrik pada tab Input Rubrik Individual.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {assessments.map((ass) => (
                <article
                  key={ass.id}
                  className="bg-white border border-[#E8E4F3] rounded-2xl p-6 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#57506B] mb-2">
                      <span className="font-mono-num font-semibold text-[#5B21B6]">
                        {ass.certificateCode}
                      </span>
                      <span>{ass.departmentCode}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#171326] mb-1">{ass.projectTitle}</h3>
                    <p className="text-xs text-[#57506B] mb-4">
                      Peserta: <strong className="text-[#171326]">{ass.studentName}</strong> (NIS {ass.nis || '-'}) · Penilai: {ass.assessorName}
                    </p>

                    <div className="grid grid-cols-4 gap-2 py-3 border-y border-[#F1EEF9] text-center">
                      <div>
                        <p className="text-[11px] text-[#57506B]">Hard Skill</p>
                        <p className="text-sm font-bold font-mono-num text-[#171326]">{ass.hardAvg.toFixed(2)}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#57506B]">Soft Skill</p>
                        <p className="text-sm font-bold font-mono-num text-[#171326]">{ass.softAvg.toFixed(2)}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#57506B]">Reflective</p>
                        <p className="text-sm font-bold font-mono-num text-[#171326]">{ass.reflectiveAvg.toFixed(2)}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#5B21B6] font-semibold">Akhir</p>
                        <p className="text-sm font-extrabold font-mono-num text-[#5B21B6]">{ass.finalScore.toFixed(2)}</p>
                      </div>
                    </div>

                    <p className="text-xs text-[#57506B] mt-3 leading-relaxed">
                      <strong className="text-[#171326]">Predikat: {ass.predicate}.</strong> {ass.notes}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => exportCertificatePdf(ass)}
                    className="min-h-[42px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#FAF9FE] border border-[#DCD6EE] hover:border-[#5B21B6] text-[#5B21B6] text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    <Award className="w-4 h-4" />
                    <span>Unduh Sertifikat Resmi PDF</span>
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

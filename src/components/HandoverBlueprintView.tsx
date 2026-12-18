import { useState } from 'react';
import { Copy, Check, Download, Server, ShieldAlert, Table2, Workflow } from 'lucide-react';
import {
  MASTERDATA_API_ENDPOINTS,
  MYSQL_39_TABLES_SQL,
  RBAC_MATRIX,
  STARTER_AUDIT_ITEMS,
} from '../lib/blueprintSql';
import { downloadTextFile } from '../lib/pdfExport';

export function HandoverBlueprintView() {
  const [tab, setTab] = useState<'audit' | 'architecture' | 'sql' | 'rbac'>('audit');
  const [copied, setCopied] = useState(false);

  const handleCopySql = async () => {
    await navigator.clipboard.writeText(MYSQL_39_TABLES_SQL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5B21B6] mb-1">
            Dokumentasi Handover Teknis · Tugas 1 s.d. Tugas 5
          </p>
          <h1 className="text-2xl font-bold text-[#171326] tracking-tight">
            Audit Starter v1.0, Arsitektur &amp; Skema SQL cPanel
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFEBF8] rounded-xl overflow-x-auto max-w-full">
          {[
            { id: 'audit', label: 'Audit & Keamanan', icon: ShieldAlert },
            { id: 'architecture', label: 'Arsitektur cPanel', icon: Server },
            { id: 'sql', label: '39 Tabel MySQL', icon: Table2 },
            { id: 'rbac', label: 'Matriks RBAC & API', icon: Workflow },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id ? 'bg-white text-[#171326] shadow-sm' : 'text-[#57506B]'
              }`}
            >
              <t.icon className="w-3.5 h-3.5 text-[#5B21B6]" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: AUDIT STARTER v1.0 */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6">
            <h2 className="text-base font-bold text-[#171326] mb-1">
              Status Pemeriksaan Arsip MOVE-SMKN1GEGER-v1.0.zip
            </h2>
            <p className="text-sm text-[#57506B] leading-relaxed">
              Berdasarkan spesifikasi handover, berikut peta audit keamanan dan perbaikan wajib
              sebelum operasional produksi untuk melindungi data pribadi seluruh siswa kelas X–XII
              SMKN 1 Geger. Apabila berkas ZIP starter PHP diunggah ke sesi ini, audit kode baris
              demi baris dapat langsung dijalankan dan diperbaiki ke rilis v1.1.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {STARTER_AUDIT_ITEMS.map((item) => (
              <article key={item.area} className="bg-white border border-[#E8E4F3] rounded-2xl p-5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#171326]">{item.area}</span>
                  <span
                    className={`font-semibold ${
                      item.severity === 'Kritis'
                        ? 'text-rose-700'
                        : item.severity === 'Tinggi'
                        ? 'text-amber-700'
                        : 'text-[#5B21B6]'
                    }`}
                  >
                    Prioritas {item.severity}
                  </span>
                </div>
                <p className="text-xs text-[#57506B] leading-relaxed">
                  <strong className="text-[#171326]">Temuan:</strong> {item.finding}
                </p>
                <p className="text-xs text-[#57506B] leading-relaxed pt-2 border-t border-[#F1EEF9]">
                  <strong className="text-[#5B21B6]">Rekomendasi Perbaikan:</strong> {item.remediation}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: ARCHITECTURE & CPANEL DEPLOYMENT SOP */}
      {tab === 'architecture' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#171326]">
              Keputusan Arsitektur Jangka Panjang (cPanel Jupiter · PHP 8.5 · Tanpa Terminal)
            </h2>
            <p className="text-sm text-[#57506B] leading-relaxed">
              Untuk kebutuhan 39 tabel relasional, 7 peran RBAC, rubrik 3 dimensi, CMS dinamis,
              serta pemeliharaan multi-tahun di SMKN 1 Geger, <strong>Laravel (PHP 8.5)</strong> +
              MySQL/MariaDB + Tailwind/Livewire merupakan pilihan paling berkelanjutan dibandingkan
              memperluas PHP Native tanpa framework.
            </p>
            <div className="space-y-3 text-sm text-[#57506B]">
              <div className="p-4 bg-[#FAF9FE] border border-[#EAE5F6] rounded-xl">
                <p className="font-bold text-[#171326] mb-1">1. Strategi Build Tanpa Composer di Hosting</p>
                <p className="text-xs leading-relaxed">
                  Jalankan <code>composer install --no-dev --optimize-autoloader</code> dan{' '}
                  <code>npm run build</code> di mesin build PHP 8.5, lalu kemas seluruh proyek
                  termasuk folder <code>vendor/</code> dan <code>public/build/</code> ke dalam arsip
                  berversi (<code>MOVE-SMKN1GEGER-v2.0.zip</code>).
                </p>
              </div>
              <div className="p-4 bg-[#FAF9FE] border border-[#EAE5F6] rounded-xl">
                <p className="font-bold text-[#171326] mb-1">2. Struktur Aman Subdomain move.smkn1geger.sch.id</p>
                <p className="text-xs leading-relaxed">
                  Letakkan inti aplikasi Laravel di <code>/home/smkngege/move_core/</code> (di luar
                  web root agar <code>.env</code> tidak pernah terekspos) dan arahkan Document Root
                  subdomain ke <code>/home/smkngege/move_core/public</code>. Website publik lama di{' '}
                  <code>smkn1geger.sch.id/move/</code> tetap utuh dan mengonsumsi REST API publik.
                </p>
              </div>
              <div className="p-4 bg-[#FAF9FE] border border-[#EAE5F6] rounded-xl">
                <p className="font-bold text-[#171326] mb-1">3. Prosedur Upgrade &amp; Backup Tanpa Menimpa Data</p>
                <p className="text-xs leading-relaxed">
                  Sebelum upgrade versi (v1.1 → v2.0), ekspor SQL via phpMyAdmin dan arsipkan folder{' '}
                  <code>storage/app/</code> + file <code>.env</code>. Paket ZIP upgrade tidak pernah
                  menyertakan <code>.env</code> maupun <code>storage/uploads</code>, serta menjalankan
                  skrip migrasi idempoten.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#171326]">Roadmap Pembangunan Fase 0–7</h2>
            <ol className="space-y-2.5 text-xs text-[#57506B]">
              {[
                ['Fase 0', 'Audit starter v1.0, ERD 39 tabel & matriks keamanan RBAC'],
                ['Fase 1', 'Foundation autentikasi, 7 peran RBAC, Master Data & Audit Log'],
                ['Fase 2', 'Program induk MOVE & Manajemen Proyek (10 status siklus)'],
                ['Fase 3', 'Empat Fase MOVE (I-A-R-D), Jurnal Aktivitas & Kompresi Foto HP'],
                ['Fase 4', 'Asesmen Rubrik 3 Dimensi Individual, Portofolio & Sertifikat PDF'],
                ['Fase 5', 'CMS Dinamis & Sinkronisasi Website Publik smkn1geger.sch.id/move'],
                ['Fase 6', 'Dashboard Eksekutif, Impact Tracker Terverifikasi & Ekspor PDF/CSV'],
                ['Fase 7', 'Integrasi REST API Masterdata, PWA, Security Hardening & cPanel ZIP'],
              ].map(([phase, desc]) => (
                <li key={phase} className="flex items-start gap-3 py-1.5 border-b border-[#F4F1FA] last:border-0">
                  <span className="font-mono-num font-bold text-[#5B21B6] shrink-0">{phase}</span>
                  <span>{desc}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {/* TAB 3: 39 TABLES MYSQL SCHEMA */}
      {tab === 'sql' && (
        <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#171326]">
                Skema Database Relasional 39 Tabel (MySQL 8 / MariaDB)
              </h2>
              <p className="text-xs text-[#57506B]">
                Siap diimpor langsung melalui phpMyAdmin cPanel — dilengkapi InnoDB, Foreign Key, Index, dan UTF8MB4.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopySql}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#DCD6EE] hover:border-[#5B21B6] rounded-lg text-xs font-semibold cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5 text-[#5B21B6]" />}
                <span>{copied ? 'Tersalin' : 'Salin SQL'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile('move_smkn1geger_39_tables.sql', MYSQL_39_TABLES_SQL, 'application/sql;charset=utf-8')
                }
                className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#5B21B6] hover:bg-[#4C1D95] text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh File .SQL</span>
              </button>
            </div>
          </div>

          <pre className="bg-[#171326] text-[#EDE9FE] text-xs font-mono-num p-5 rounded-xl overflow-x-auto max-h-[460px] leading-relaxed">
            {MYSQL_39_TABLES_SQL}
          </pre>
        </div>
      )}

      {/* TAB 4: RBAC MATRIX & MASTERDATA API */}
      {tab === 'rbac' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6">
            <h2 className="text-base font-bold text-[#171326] mb-4">
              Matriks Hak Akses 7 Peran Operasional (RBAC)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#EFEBF8] text-[#57506B]">
                    <th className="py-2.5 pr-4 font-semibold">Modul</th>
                    <th className="py-2.5 px-2 font-semibold">Super Admin</th>
                    <th className="py-2.5 px-2 font-semibold">Admin</th>
                    <th className="py-2.5 px-2 font-semibold">Kepsek</th>
                    <th className="py-2.5 px-2 font-semibold">Waka Kur</th>
                    <th className="py-2.5 px-2 font-semibold">Guru</th>
                    <th className="py-2.5 px-2 font-semibold">Siswa</th>
                    <th className="py-2.5 pl-2 font-semibold">Mitra</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F1FA]">
                  {RBAC_MATRIX.map((row) => (
                    <tr key={row.module} className="hover:bg-[#FAF9FE]">
                      <td className="py-2.5 pr-4 font-semibold text-[#171326]">{row.module}</td>
                      <td className="py-2.5 px-2 text-[#5B21B6] font-medium">{row.super_admin}</td>
                      <td className="py-2.5 px-2 text-[#57506B]">{row.admin_sekolah}</td>
                      <td className="py-2.5 px-2 text-[#57506B]">{row.kepala_sekolah}</td>
                      <td className="py-2.5 px-2 text-[#57506B]">{row.waka_kurikulum}</td>
                      <td className="py-2.5 px-2 text-[#57506B]">{row.guru_pembimbing}</td>
                      <td className="py-2.5 px-2 text-[#57506B]">{row.siswa}</td>
                      <td className="py-2.5 pl-2 text-[#57506B]">{row.mitra}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6">
            <h2 className="text-base font-bold text-[#171326] mb-1">
              Spesifikasi REST API Integrasi Masterdata &amp; Website Publik
            </h2>
            <p className="text-xs text-[#57506B] mb-4">
              Dirancang dengan fallback lokal mandiri apabila server Masterdata SMKN 1 Geger sedang luring.
            </p>
            <div className="divide-y divide-[#F1EEF9]">
              {MASTERDATA_API_ENDPOINTS.map((ep) => (
                <div key={ep.path} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="font-mono-num">
                    <span className="font-bold text-[#5B21B6] mr-2">{ep.method}</span>
                    <span className="text-[#171326]">{ep.path}</span>
                  </div>
                  <span className="text-[#57506B]">{ep.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

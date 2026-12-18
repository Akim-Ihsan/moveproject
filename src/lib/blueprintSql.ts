// Technical Handover Blueprint & cPanel Relational MySQL/MariaDB Migration Package
// Covers Bagian 5, 6, 7, 10, 11, and Tugas 1-5 of the MOVE SMKN 1 Geger Handover Specification

export const MYSQL_39_TABLES_SQL = `-- ============================================================================
-- MOVE SMKN 1 GEGER — Relational Database Schema (MySQL 8.0 / MariaDB 10.6+)
-- Integrated Community Service Based Vocational Learning Platform
-- Institusi: SMK Negeri 1 Geger, Kabupaten Madiun, Jawa Timur
-- Target Hosting: cPanel (PHP 8.5 / MySQL / MariaDB, InnoDB, utf8mb4_unicode_ci)
-- Total Tabel Inti: 39 Tabel Relasional Terstruktur dengan Foreign Keys & Index
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. roles
CREATE TABLE IF NOT EXISTS roles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. permissions
CREATE TABLE IF NOT EXISTS permissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(80) NOT NULL UNIQUE,
  module VARCHAR(50) NOT NULL,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. users
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role_id BIGINT UNSIGNED NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(30) NULL,
  avatar_path VARCHAR(255) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. departments (Kompetensi Keahlian)
CREATE TABLE IF NOT EXISTS departments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  head_teacher_name VARCHAR(120) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. academic_years
CREATE TABLE IF NOT EXISTS academic_years (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(20) NOT NULL UNIQUE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. semesters
CREATE TABLE IF NOT EXISTS semesters (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  academic_year_id BIGINT UNSIGNED NOT NULL,
  name ENUM('Ganjil', 'Genap') NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_semesters_ay FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. classes
CREATE TABLE IF NOT EXISTS classes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  department_id BIGINT UNSIGNED NOT NULL,
  academic_year_id BIGINT UNSIGNED NOT NULL,
  grade_level ENUM('X', 'XI', 'XII') NOT NULL,
  name VARCHAR(40) NOT NULL,
  homeroom_teacher_id BIGINT UNSIGNED NULL,
  CONSTRAINT fk_classes_dept FOREIGN KEY (department_id) REFERENCES departments(id),
  CONSTRAINT fk_classes_ay FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
  INDEX idx_classes_dept_grade (department_id, grade_level)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. students
CREATE TABLE IF NOT EXISTS students (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  nis VARCHAR(30) NOT NULL UNIQUE,
  nisn VARCHAR(30) NULL UNIQUE,
  department_id BIGINT UNSIGNED NOT NULL,
  class_id BIGINT UNSIGNED NOT NULL,
  masterdata_external_id VARCHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_students_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_students_dept FOREIGN KEY (department_id) REFERENCES departments(id),
  CONSTRAINT fk_students_class FOREIGN KEY (class_id) REFERENCES classes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. teachers
CREATE TABLE IF NOT EXISTS teachers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  nip VARCHAR(40) NULL UNIQUE,
  department_id BIGINT UNSIGNED NULL,
  specialization VARCHAR(120) NULL,
  masterdata_external_id VARCHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_teachers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_teachers_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. programs
CREATE TABLE IF NOT EXISTS programs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  objective TEXT NOT NULL,
  target_audience VARCHAR(200) NOT NULL,
  description TEXT NULL,
  pic_user_id BIGINT UNSIGNED NULL,
  department_id BIGINT UNSIGNED NULL,
  period VARCHAR(64) NOT NULL,
  success_indicator TEXT NOT NULL,
  status ENUM('draft', 'active', 'archived') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_programs_pic FOREIGN KEY (pic_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_programs_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. partners
CREATE TABLE IF NOT EXISTS partners (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NULL,
  name VARCHAR(160) NOT NULL,
  organization_type VARCHAR(80) NOT NULL,
  address VARCHAR(255) NOT NULL,
  contact_person VARCHAR(120) NOT NULL,
  phone VARCHAR(30) NULL,
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_partners_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. projects
CREATE TABLE IF NOT EXISTS projects (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_number VARCHAR(40) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  category VARCHAR(80) NOT NULL,
  program_id BIGINT UNSIGNED NOT NULL,
  department_id BIGINT UNSIGNED NOT NULL,
  class_id BIGINT UNSIGNED NOT NULL,
  academic_year_id BIGINT UNSIGNED NOT NULL,
  semester_id BIGINT UNSIGNED NOT NULL,
  leader_student_id BIGINT UNSIGNED NOT NULL,
  location VARCHAR(180) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  problem_statement TEXT NOT NULL,
  proposed_solution TEXT NOT NULL,
  target_output TEXT NOT NULL,
  success_indicator TEXT NOT NULL,
  status ENUM('draft','submitted','revision','approved','in_progress','monitoring','completed','verified','published','rejected') NOT NULL DEFAULT 'draft',
  is_sustainable TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_projects_program FOREIGN KEY (program_id) REFERENCES programs(id),
  CONSTRAINT fk_projects_dept FOREIGN KEY (department_id) REFERENCES departments(id),
  CONSTRAINT fk_projects_class FOREIGN KEY (class_id) REFERENCES classes(id),
  CONSTRAINT fk_projects_ay FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
  CONSTRAINT fk_projects_sem FOREIGN KEY (semester_id) REFERENCES semesters(id),
  CONSTRAINT fk_projects_leader FOREIGN KEY (leader_student_id) REFERENCES students(id),
  INDEX idx_projects_status_dept (status, department_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. project_members
CREATE TABLE IF NOT EXISTS project_members (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  role_in_team VARCHAR(80) NOT NULL,
  contribution_summary TEXT NULL,
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_project_student (project_id, student_id),
  CONSTRAINT fk_pm_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_pm_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. project_supervisors
CREATE TABLE IF NOT EXISTS project_supervisors (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  teacher_id BIGINT UNSIGNED NOT NULL,
  is_primary TINYINT(1) NOT NULL DEFAULT 1,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_project_teacher (project_id, teacher_id),
  CONSTRAINT fk_ps_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_ps_teacher FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. project_partners
CREATE TABLE IF NOT EXISTS project_partners (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  partner_id BIGINT UNSIGNED NOT NULL,
  confirmation_status ENUM('pending','confirmed','completed') NOT NULL DEFAULT 'pending',
  CONSTRAINT fk_pp_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_pp_partner FOREIGN KEY (partner_id) REFERENCES partners(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. project_investigations
CREATE TABLE IF NOT EXISTS project_investigations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  problem_identification TEXT NOT NULL,
  field_observation TEXT NOT NULL,
  needs_analysis TEXT NOT NULL,
  initial_condition TEXT NOT NULL,
  solution_blueprint TEXT NOT NULL,
  status ENUM('draft','submitted','revision','verified') NOT NULL DEFAULT 'draft',
  verified_by_teacher_id BIGINT UNSIGNED NULL,
  teacher_feedback TEXT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_inv_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. project_plans
CREATE TABLE IF NOT EXISTS project_plans (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  milestone_title VARCHAR(160) NOT NULL,
  planned_date DATE NOT NULL,
  tools_needed TEXT NULL,
  safety_protocol TEXT NULL,
  status ENUM('planned','done','delayed') NOT NULL DEFAULT 'planned',
  CONSTRAINT fk_plans_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. project_activities
CREATE TABLE IF NOT EXISTS project_activities (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  activity_date DATE NOT NULL,
  title VARCHAR(160) NOT NULL,
  location VARCHAR(180) NOT NULL,
  services_delivered INT UNSIGNED NOT NULL DEFAULT 0,
  products_delivered INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('draft','submitted','verified') NOT NULL DEFAULT 'draft',
  CONSTRAINT fk_act_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. project_journals
CREATE TABLE IF NOT EXISTS project_journals (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  journal_date DATE NOT NULL,
  activity_summary VARCHAR(200) NOT NULL,
  location VARCHAR(180) NOT NULL,
  participants_note VARCHAR(255) NULL,
  outcome TEXT NOT NULL,
  obstacles TEXT NULL,
  solution TEXT NULL,
  follow_up TEXT NULL,
  verification_status ENUM('pending','approved','revision') NOT NULL DEFAULT 'pending',
  teacher_feedback TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_jrn_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_jrn_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  INDEX idx_journals_student_status (student_id, verification_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. project_documents
CREATE TABLE IF NOT EXISTS project_documents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  journal_id BIGINT UNSIGNED NULL,
  uploaded_by_user_id BIGINT UNSIGNED NOT NULL,
  file_path VARCHAR(255) NOT NULL,
  mime_type VARCHAR(80) NOT NULL,
  file_size_bytes INT UNSIGNED NOT NULL,
  category VARCHAR(60) NOT NULL,
  caption VARCHAR(255) NULL,
  privacy ENUM('internal','public_approved') NOT NULL DEFAULT 'internal',
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_doc_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_doc_journal FOREIGN KEY (journal_id) REFERENCES project_journals(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. project_evaluations (Demonstration & Final PDCA Check/Act)
CREATE TABLE IF NOT EXISTS project_evaluations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  presentation_summary TEXT NOT NULL,
  deliverable_type ENUM('produk','jasa','kombinasi') NOT NULL,
  final_report_path VARCHAR(255) NULL,
  video_url VARCHAR(255) NULL,
  verified_by_teacher_id BIGINT UNSIGNED NULL,
  verified_at TIMESTAMP NULL,
  CONSTRAINT fk_eval_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. student_reflections
CREATE TABLE IF NOT EXISTS student_reflections (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  personal_contribution TEXT NOT NULL,
  competencies_applied TEXT NOT NULL,
  key_learnings TEXT NOT NULL,
  obstacles_faced TEXT NULL,
  improvement_plan TEXT NOT NULL,
  teacher_feedback TEXT NULL,
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_reflection_project_student (project_id, student_id),
  CONSTRAINT fk_ref_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_ref_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 23. assessment_rubrics
CREATE TABLE IF NOT EXISTS assessment_rubrics (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  department_id BIGINT UNSIGNED NULL,
  dimension ENUM('hard_skill','soft_skill','reflective_learning') NOT NULL,
  criterion_code VARCHAR(40) NOT NULL,
  criterion_name VARCHAR(120) NOT NULL,
  weight DECIMAL(5,2) NOT NULL DEFAULT 1.00,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 24. assessments (Individual per student — never forced equal to group)
CREATE TABLE IF NOT EXISTS assessments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  assessor_teacher_id BIGINT UNSIGNED NOT NULL,
  hard_skill_avg DECIMAL(4,2) NOT NULL,
  soft_skill_avg DECIMAL(4,2) NOT NULL,
  reflective_avg DECIMAL(4,2) NOT NULL,
  final_score DECIMAL(4,2) NOT NULL,
  predicate VARCHAR(48) NOT NULL,
  notes TEXT NULL,
  assessed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_assessment_project_student (project_id, student_id),
  CONSTRAINT fk_ass_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_ass_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_ass_teacher FOREIGN KEY (assessor_teacher_id) REFERENCES teachers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 25. assessment_scores
CREATE TABLE IF NOT EXISTS assessment_scores (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  assessment_id BIGINT UNSIGNED NOT NULL,
  rubric_id BIGINT UNSIGNED NOT NULL,
  score TINYINT UNSIGNED NOT NULL CHECK (score BETWEEN 1 AND 4),
  CONSTRAINT fk_as_assessment FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE,
  CONSTRAINT fk_as_rubric FOREIGN KEY (rubric_id) REFERENCES assessment_rubrics(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 26. community_requests
CREATE TABLE IF NOT EXISTS community_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  partner_id BIGINT UNSIGNED NULL,
  requester_name VARCHAR(140) NOT NULL,
  organization_type VARCHAR(80) NOT NULL,
  department_id BIGINT UNSIGNED NULL,
  service_category VARCHAR(100) NOT NULL,
  location VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  urgency ENUM('normal','prioritas') NOT NULL DEFAULT 'normal',
  status ENUM('pending','reviewed','matched','completed','declined') NOT NULL DEFAULT 'pending',
  matched_project_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 27. beneficiaries
CREATE TABLE IF NOT EXISTS beneficiaries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  group_name VARCHAR(160) NOT NULL,
  recipient_count INT UNSIGNED NOT NULL DEFAULT 0,
  service_type VARCHAR(100) NOT NULL,
  satisfaction_score DECIMAL(3,2) NULL,
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_ben_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 28. testimonials
CREATE TABLE IF NOT EXISTS testimonials (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NULL,
  partner_id BIGINT UNSIGNED NULL,
  author_name VARCHAR(120) NOT NULL,
  author_role VARCHAR(120) NOT NULL,
  organization VARCHAR(140) NOT NULL,
  rating TINYINT UNSIGNED NOT NULL DEFAULT 5,
  quote TEXT NOT NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 29. achievements
CREATE TABLE IF NOT EXISTS achievements (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  level VARCHAR(60) NOT NULL,
  recipient_names VARCHAR(255) NOT NULL,
  department_id BIGINT UNSIGNED NULL,
  achieved_date DATE NOT NULL,
  description TEXT NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 30. portfolios
CREATE TABLE IF NOT EXISTS portfolios (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id BIGINT UNSIGNED NOT NULL UNIQUE,
  public_slug VARCHAR(100) NOT NULL UNIQUE,
  bio TEXT NULL,
  is_public TINYINT(1) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_port_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 31. certificates
CREATE TABLE IF NOT EXISTS certificates (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  certificate_code VARCHAR(64) NOT NULL UNIQUE,
  student_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  assessment_id BIGINT UNSIGNED NOT NULL,
  issued_date DATE NOT NULL,
  verification_hash VARCHAR(64) NOT NULL,
  CONSTRAINT fk_cert_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_cert_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 32. notifications
CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  body VARCHAR(300) NOT NULL,
  link_path VARCHAR(200) NULL,
  read_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_user_read (user_id, read_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 33. monitoring_logs
CREATE TABLE IF NOT EXISTS monitoring_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  monitor_user_id BIGINT UNSIGNED NOT NULL,
  visit_date DATE NOT NULL,
  progress_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
  findings TEXT NOT NULL,
  recommendation TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 34. news
CREATE TABLE IF NOT EXISTS news (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(160) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  excerpt VARCHAR(400) NOT NULL,
  body LONGTEXT NOT NULL,
  cover_image VARCHAR(255) NULL,
  author_user_id BIGINT UNSIGNED NOT NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  published_at TIMESTAMP NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 35. galleries
CREATE TABLE IF NOT EXISTS galleries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  category VARCHAR(80) NOT NULL,
  media_type ENUM('photo','video') NOT NULL DEFAULT 'photo',
  media_path VARCHAR(255) NOT NULL,
  caption VARCHAR(255) NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 36. learning_resources
CREATE TABLE IF NOT EXISTS learning_resources (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  resource_type ENUM('panduan','template','rubrik','modul') NOT NULL,
  file_url VARCHAR(255) NOT NULL,
  description TEXT NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 37. move_contents
CREATE TABLE IF NOT EXISTS move_contents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  section_key VARCHAR(80) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  content_body LONGTEXT NOT NULL,
  updated_by_user_id BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 38. audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user_id BIGINT UNSIGNED NULL,
  actor_role VARCHAR(40) NOT NULL,
  action VARCHAR(80) NOT NULL,
  target_table VARCHAR(64) NOT NULL,
  target_id VARCHAR(64) NOT NULL,
  summary VARCHAR(300) NOT NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_table_date (target_table, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 39. settings
CREATE TABLE IF NOT EXISTS settings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  setting_key VARCHAR(80) NOT NULL UNIQUE,
  setting_value TEXT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
`;

export const STARTER_AUDIT_ITEMS = [
  {
    area: 'Query Dashboard Siswa (COUNT Bug)',
    severity: 'Tinggi',
    finding: 'Starter PHP Native v1.0 belum mengambil nilai agregasi COUNT(*) dengan fetchColumn() pada ringkasan jumlah jurnal siswa sehingga statistik tidak akurat.',
    remediation: 'Gunakan prepared statement SELECT COUNT(*) FROM project_journals WHERE student_id = :sid dengan (int) $stmt->fetchColumn() dan index (student_id, verification_status).',
  },
  {
    area: 'Otorisasi Proyek & Jurnal (IDOR)',
    severity: 'Kritis',
    finding: 'Pembatasan akses proyek dan jurnal di paket starter belum memverifikasi relasi keanggotaan project_members / project_supervisors di setiap endpoint.',
    remediation: 'Terapkan Policy/Gate terpusat (ProjectPolicy, JournalPolicy) yang memvalidasi keanggotaan tim, guru pembimbing, atau role pimpinan sebelum membaca atau mengubah record.',
  },
  {
    area: 'Keamanan Session & CSRF (PHP 8.5)',
    severity: 'Tinggi',
    finding: 'Session cookie harus menggunakan HttpOnly, Secure, SameSite=Lax/Strict, regenerasi ID saat login, dan proteksi token CSRF pada seluruh form POST.',
    remediation: 'Aktifkan session_regenerate_id(true) saat autentikasi, validasi CSRF token hash_equals() di middleware, dan pastikan display_errors=Off di produksi.',
  },
  {
    area: 'Privasi Data & Moderasi Dokumentasi',
    severity: 'Tinggi',
    finding: 'Upload foto lapangan siswa berisiko langsung tampil publik tanpa persetujuan guru pembimbing serta berpotensi membocorkan PII siswa.',
    remediation: 'Simpan berkas di storage terproteksi di luar public_html atau lewat controller berotorisasi, kompresi otomatis WebP/JPEG, dan wajibkan approval guru sebelum privacy = public_approved.',
  },
  {
    area: 'Arsitektur Jangka Panjang (cPanel tanpa Terminal)',
    severity: 'Arsitektur',
    finding: 'PHP Native cepat dipasang namun sulit dipelihara untuk 39 tabel & 7 role; Laravel 12/13 ideal jangka panjang tetapi butuh pre-built vendor ZIP karena hosting tidak menyediakan Terminal/Composer.',
    remediation: 'Rekomendasi: Bangun arsitektur modular Laravel (kompatibel PHP 8.5) di CI/development, jalankan composer install --no-dev --optimize-autoloader dan npm run build secara lokal, lalu rilis ZIP berversi (v1.1, v2.0) dengan pemisahan .env & storage agar upgrade tidak menimpa data produksi.',
  },
];

export const RBAC_MATRIX = [
  { module: 'Dashboard Eksekutif & Impact Tracker', super_admin: 'Penuh', admin_sekolah: 'Penuh', kepala_sekolah: 'Baca & Export', waka_kurikulum: 'Baca & Export', guru_pembimbing: 'Bimbingan', siswa: 'Ringkasan', mitra: 'Publik' },
  { module: 'Master Data & Integrasi API Masterdata', super_admin: 'Penuh', admin_sekolah: 'Kelola', kepala_sekolah: 'Baca', waka_kurikulum: 'Baca', guru_pembimbing: 'Baca', siswa: '—', mitra: '—' },
  { module: 'Program MOVE', super_admin: 'Penuh', admin_sekolah: 'Kelola', kepala_sekolah: 'Baca & Approve', waka_kurikulum: 'Kelola', guru_pembimbing: 'Baca', siswa: 'Baca', mitra: 'Baca Publik' },
  { module: 'Proyek MOVE & 4 Fase (I-A-R-D)', super_admin: 'Penuh', admin_sekolah: 'Kelola', kepala_sekolah: 'Monitor', waka_kurikulum: 'Monitor', guru_pembimbing: 'Verifikasi', siswa: 'Ajukan & Isi', mitra: 'Konfirmasi' },
  { module: 'Jurnal Aktivitas & Moderasi Foto', super_admin: 'Penuh', admin_sekolah: 'Moderasi', kepala_sekolah: 'Baca', waka_kurikulum: 'Monitor', guru_pembimbing: 'Verifikasi', siswa: 'Isi & Unggah', mitra: 'Publik Disetujui' },
  { module: 'Asesmen Rubrik 3 Dimensi (Individual)', super_admin: 'Penuh', admin_sekolah: 'Baca & Export', kepala_sekolah: 'Baca', waka_kurikulum: 'Monitor', guru_pembimbing: 'Nilai Individual', siswa: 'Nilai Pribadi', mitra: '—' },
  { module: 'Portofolio Digital & Sertifikat PDF', super_admin: 'Penuh', admin_sekolah: 'Terbitkan', kepala_sekolah: 'Monitor', waka_kurikulum: 'Monitor', guru_pembimbing: 'Baca Bimbingan', siswa: 'Unduh PDF', mitra: 'Verifikasi Kode' },
  { module: 'Community Partner & Testimoni', super_admin: 'Penuh', admin_sekolah: 'Kelola', kepala_sekolah: 'Baca', waka_kurikulum: 'Match Proyek', guru_pembimbing: 'Baca', siswa: 'Baca', mitra: 'Ajukan & Nilai' },
  { module: 'CMS Website Publik', super_admin: 'Penuh', admin_sekolah: 'Kelola', kepala_sekolah: 'Baca', waka_kurikulum: 'Kelola', guru_pembimbing: '—', siswa: '—', mitra: 'Baca Publik' },
  { module: 'Audit Log & Backup / Restore', super_admin: 'Penuh', admin_sekolah: 'Baca', kepala_sekolah: 'Baca', waka_kurikulum: 'Baca', guru_pembimbing: '—', siswa: '—', mitra: '—' },
];

export const MASTERDATA_API_ENDPOINTS = [
  { method: 'GET', path: '/api/v1/masterdata/departments', desc: 'Sinkronisasi daftar kompetensi keahlian aktif SMKN 1 Geger' },
  { method: 'GET', path: '/api/v1/masterdata/classes?academic_year=2026/2027', desc: 'Sinkronisasi rombongan belajar kelas X, XI, dan XII' },
  { method: 'GET', path: '/api/v1/masterdata/students?page=1&limit=100', desc: 'Sinkronisasi data induk siswa (NIS, NISN, kelas, jurusan) dengan fallback lokal mandiri' },
  { method: 'GET', path: '/api/v1/masterdata/teachers', desc: 'Sinkronisasi data guru pembimbing dan penanggung jawab program' },
  { method: 'GET', path: '/api/v1/public/impact-summary', desc: 'Endpoint publik untuk website smkn1geger.sch.id/move/ (hanya kegiatan terverifikasi)' },
  { method: 'GET', path: '/api/v1/public/showcase?limit=12', desc: 'Feed JSON showcase proyek, berita, prestasi, dan testimoni terpublikasi' },
];

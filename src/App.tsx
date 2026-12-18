import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Award,
  BarChart3,
  FileCode2,
  FolderKanban,
  Globe,
  LogOut,
  Settings2,
} from 'lucide-react';
import { auth, logOut, signInWithGoogle } from './lib/firebase';
import {
  ensureUserProfile,
  fetchPublicCatalog,
  fetchWorkspaceData,
  seedInitialSchoolData,
} from './lib/moveService';
import { getRolePermissions, type WorkspaceTabId } from './lib/rbac';
import {
  GENERATED_ASSETS,
  ROLE_LABELS,
  UserRole,
  type AuditLog,
  type CmsContent,
  type CommunityRequest,
  type FieldServiceRecord,
  type MasterItem,
  type MoveProgram,
  type MoveProject,
  type PortalConfig,
  type UserProfile,
} from './types/move';
import { DEFAULT_PORTAL_CONFIG } from './data/portalDefaults';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MoveImage } from './components/MoveImage';
import { PublicPortal } from './components/PublicPortal';
import { ExecutiveDashboard } from './components/ExecutiveDashboard';
import { ProjectsWorkspace } from './components/ProjectsWorkspace';
import { AssessmentPortfolioView } from './components/AssessmentPortfolioView';
import { OperationsAndCmsView } from './components/OperationsAndCmsView';
import { HandoverBlueprintView } from './components/HandoverBlueprintView';

type AppNavTab = WorkspaceTabId;

function MovePlatformShell() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Mode: 'public' (smkn1geger.sch.id/move) vs 'workspace' (move.smkn1geger.sch.id)
  const [viewMode, setViewMode] = useState<'public' | 'workspace'>('public');
  const [activeTab, setActiveTab] = useState<AppNavTab>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [rolePreview, setRolePreview] = useState<UserRole | null>(null);

  // Live Firestore datasets
  const [projects, setProjects] = useState<MoveProject[]>([]);
  const [programs, setPrograms] = useState<MoveProgram[]>([]);
  const [masterItems, setMasterItems] = useState<MasterItem[]>([]);
  const [cmsContents, setCmsContents] = useState<CmsContent[]>([]);
  const [requests, setRequests] = useState<CommunityRequest[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [portalConfig, setPortalConfig] = useState<PortalConfig>(DEFAULT_PORTAL_CONFIG);
  const [serviceRecords, setServiceRecords] = useState<FieldServiceRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 4200);
  };

  const loadPublic = async () => {
    setLoadingData(true);
    try {
      const cat = await fetchPublicCatalog();
      setProjects(cat.projects);
      setPrograms(cat.programs);
      setCmsContents(cat.cmsContents);
      setMasterItems(cat.masterItems);
      setRequests(cat.testimonials);
      setPortalConfig(cat.portalConfig);
      setServiceRecords(cat.serviceRecords);
    } catch (err) {
      console.error('Public load error:', err);
    } finally {
      setLoadingData(false);
    }
  };

  const loadWorkspace = async (prof: UserProfile) => {
    setLoadingData(true);
    try {
      const data = await fetchWorkspaceData(prof);
      setProjects(data.projects);
      setPrograms(data.programs);
      setMasterItems(data.masterItems);
      setCmsContents(data.cmsContents);
      setRequests(data.requests);
      setUsers(data.users);
      setAuditLogs(data.auditLogs);
      setPortalConfig(data.portalConfig);
      setServiceRecords(data.serviceRecords);
    } catch (err) {
      console.error('Workspace load error:', err);
      notify('Gagal memuat sebagian data workspace. Silakan muat ulang.');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const prof = await ensureUserProfile(user);
          setProfile(prof);
          await loadWorkspace(prof);
        } catch (err) {
          console.error('Auth profile init error:', err);
        }
      } else {
        setProfile(null);
        setRolePreview(null);
        setViewMode('public');
        await loadPublic();
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const effectiveRoleForEffect = rolePreview ?? profile?.role ?? UserRole.SISWA;
  useEffect(() => {
    const perms = getRolePermissions(effectiveRoleForEffect);
    if (!perms.allowedTabs.includes(activeTab)) {
      setActiveTab('dashboard');
      setSelectedProjectId(null);
    }
  }, [effectiveRoleForEffect, activeTab]);

  const handleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      await signInWithGoogle();
      setViewMode('workspace');
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code === 'auth/cancelled-popup-request' || code === 'auth/popup-closed-by-user') {
        notify('Jendela masuk Google ditutup. Silakan klik Masuk Aplikasi lagi jika ingin melanjutkan.');
        return;
      }
      if (code === 'auth/popup-blocked') {
        notify('Pop-up login diblokir oleh browser. Mohon izinkan pop-up untuk situs ini lalu coba lagi.');
        return;
      }
      console.error('Sign in failed:', err);
      notify('Gagal masuk dengan Google. Silakan coba beberapa saat lagi.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setViewMode('public');
    setSelectedProjectId(null);
    notify('Anda telah keluar dari Aplikasi Manajemen MOVE.');
  };

  const handleRefresh = async () => {
    if (profile) {
      await loadWorkspace(profile);
    } else {
      await loadPublic();
    }
  };

  const handleSeedData = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      await seedInitialSchoolData(profile);
      await loadWorkspace(profile);
      notify('Data riil MOVE TSM SMKN 1 Geger (3 kelompok, 9 murid, 9 desa, 21 unit motor) berhasil disinkronkan.');
    } catch (err) {
      console.error('Seed error:', err);
      notify('Gagal menginisialisasi data awal. Pastikan akun Anda berhak akses Admin.');
    } finally {
      setSeeding(false);
    }
  };

  const gmpQuotaBanner = gmpQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  // Show Public Portal when in public mode or not authenticated
  if (viewMode === 'public' || !firebaseUser || !profile) {
    return (
      <>
        {gmpQuotaBanner}
        <PublicPortal
          projects={projects}
          programs={programs}
          cmsContents={cmsContents.filter((c) => c.published)}
          testimonials={requests.filter((r) => r.status === 'completed' && r.rating > 0)}
          portalConfig={portalConfig}
          serviceRecords={serviceRecords.filter((r) => r.published)}
          loading={!authReady || loadingData}
          isAuthenticated={Boolean(firebaseUser && profile)}
          currentUserProfile={profile}
          onEnterApp={() => setViewMode('workspace')}
          onSignIn={handleSignIn}
          onNotify={notify}
        />
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#171326] text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg">
            {toast}
          </div>
        )}
      </>
    );
  }

  const effectiveRole = rolePreview ?? profile.role;
  const permissions = getRolePermissions(effectiveRole);
  const isPreviewingRole = profile.role === UserRole.SUPER_ADMIN && effectiveRole !== profile.role;

  const allNavMeta: Record<AppNavTab, typeof BarChart3> = {
    dashboard: BarChart3,
    projects: FolderKanban,
    assessment: Award,
    operations: Settings2,
    blueprint: FileCode2,
  };

  const navItems = permissions.allowedTabs.map((id) => ({
    id,
    label: permissions.navLabels[id].label,
    shortLabel: permissions.navLabels[id].shortLabel,
    icon: allNavMeta[id],
  }));

  const mobileGridClass =
    navItems.length === 3 ? 'grid-cols-3' : navItems.length === 4 ? 'grid-cols-4' : 'grid-cols-5';

  return (
    <>
      {gmpQuotaBanner}
      <div className="min-h-screen move-workspace-bg text-[#1A1033] flex flex-col lg:flex-row">
      {/* Desktop Left Royal Purple Navigation Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-gradient-to-b from-[#1E0C3F] via-[#2A1256] to-[#1A0A36] text-white border-r border-[#6D28D9]/30 shadow-[6px_0_28px_-14px_rgba(24,10,51,0.55)] z-30">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-white/12">
          <div className="p-0.5 rounded-lg bg-white/95 shrink-0">
            <MoveImage
              src={GENERATED_ASSETS.crest}
              alt="SMKN 1 Geger"
              className="w-8 h-8 rounded-md object-cover"
            />
          </div>
          <span className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap">
            MOVE SMKN 1 Geger
          </span>
        </div>

        <nav aria-label="Navigasi Workspace MOVE" className="flex-1 px-3 py-5 space-y-1.5">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id !== 'projects') setSelectedProjectId(null);
                }}
                aria-current={active ? 'page' : undefined}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                  active
                    ? 'bg-white text-[#220E47] font-bold shadow-[0_10px_22px_-10px_rgba(0,0,0,0.55)]'
                    : 'text-[#E4DCF7] hover:bg-white/12 hover:text-white'
                }`}
              >
                <item.icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#5B21B6]' : 'text-[#C4B5FD]'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/12 space-y-3 bg-[#170831]/65">
          {profile.role === UserRole.SUPER_ADMIN && (
            <div>
              <label className="block text-[11px] font-semibold text-[#C4B5FD] mb-1">
                Pratinjau Peran (7 Role RBAC)
              </label>
              <select
                value={effectiveRole}
                onChange={(e) => {
                  const nextRole = e.target.value as UserRole;
                  setRolePreview(nextRole === profile.role ? null : nextRole);
                  setSelectedProjectId(null);
                  notify(`Pratinjau peran dialihkan ke ${ROLE_LABELS[nextRole]}.`);
                }}
                className="w-full min-h-[36px] rounded-lg border border-white/20 px-2.5 text-xs bg-[#2A1256] text-white font-medium focus:outline-none focus:border-[#FBBF24]"
              >
                {Object.values(UserRole).map((r) => (
                  <option key={r} value={r} className="bg-[#1E0C3F] text-white">
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="text-xs">
            <p className="font-bold text-white truncate">{profile.displayName}</p>
            <p className="text-[#C4B5FD] truncate">
              {ROLE_LABELS[effectiveRole]}
              {isPreviewingRole ? ' (Pratinjau)' : ''} · {profile.departmentCode}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('public')}
              className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 bg-white/12 hover:bg-[#F59E0B] border border-white/20 hover:border-[#F59E0B] rounded-lg text-xs font-bold text-white hover:text-[#1A0A36] transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Web Publik</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Keluar"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center bg-white/10 border border-white/20 hover:border-rose-400 hover:bg-rose-500/20 hover:text-rose-200 rounded-lg text-[#DDD6FE] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Compact Mobile Royal Purple Top Header */}
        <header className="lg:hidden sticky top-0 z-30 h-[56px] bg-[#220E47]/95 backdrop-blur-md border-b border-[#7C3AED]/30 px-4 flex items-center justify-between gap-2 text-white shadow-sm">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-0.5 rounded-md bg-white/95 shrink-0">
              <MoveImage
                src={GENERATED_ASSETS.crest}
                alt="SMKN 1 Geger"
                className="w-6 h-6 rounded-sm object-cover"
              />
            </div>
            <span className="font-display font-bold text-sm text-white truncate">
              MOVE · {ROLE_LABELS[effectiveRole]}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {profile.role === UserRole.SUPER_ADMIN && (
              <select
                aria-label="Pratinjau Peran"
                value={effectiveRole}
                onChange={(e) => {
                  const nextRole = e.target.value as UserRole;
                  setRolePreview(nextRole === profile.role ? null : nextRole);
                  setSelectedProjectId(null);
                }}
                className="min-h-[34px] max-w-[110px] rounded-lg border border-white/25 px-2 text-[11px] bg-[#2D145C] text-white"
              >
                {Object.values(UserRole).map((r) => (
                  <option key={r} value={r} className="bg-[#1E0C3F] text-white">
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setViewMode('public')}
              className="min-h-[34px] px-2.5 text-[11px] font-bold text-[#220E47] bg-white hover:bg-[#FBBF24] rounded-lg transition-colors cursor-pointer"
            >
              Publik
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Keluar"
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-[#DDD6FE] border border-white/25 bg-white/10 rounded-lg cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Desktop Contextual Breadcrumb Bar */}
        <header className="hidden lg:flex h-16 bg-white/88 backdrop-blur-md border-b border-[#DFD5F5] px-8 items-center justify-between sticky top-0 z-20">
          <div className="text-xs text-[#5D5475] flex items-center gap-2">
            <span className="font-medium">move.smkn1geger.sch.id</span>
            <span aria-hidden="true">/</span>
            <span className="font-bold text-[#1A1033]">
              {navItems.find((n) => n.id === activeTab)?.label || 'Dashboard'}
            </span>
          </div>
          <div className="text-xs text-[#5D5475] flex items-center gap-3">
            <span className="font-bold text-[#5B21B6]">{ROLE_LABELS[effectiveRole]}</span>
            <span aria-hidden="true">·</span>
            <span>Tahun Pelajaran 2026/2027 · Semester Ganjil</span>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {isPreviewingRole && (
            <div className="mb-5 bg-[#FFF7E6] border border-[#FDE68A] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs text-[#92400E]">
                <strong>Mode Pratinjau Peran: {ROLE_LABELS[effectiveRole]}</strong>
                <span className="mx-1.5">·</span>
                <span>{permissions.summaryText}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRolePreview(null);
                  notify('Kembali ke tampilan Super Admin.');
                }}
                className="text-xs font-bold text-[#92400E] underline hover:text-[#78350F] whitespace-nowrap self-start sm:self-auto cursor-pointer"
              >
                Kembali ke Super Admin
              </button>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <ExecutiveDashboard
              profile={profile}
              effectiveRole={effectiveRole}
              projects={projects}
              programs={programs}
              users={users}
              requests={requests}
              auditLogs={auditLogs}
              seeding={seeding}
              onSeedInitialData={handleSeedData}
              onOpenProject={(pid) => {
                setSelectedProjectId(pid);
                setActiveTab('projects');
              }}
              onNavigate={(tab) => {
                if (permissions.allowedTabs.includes(tab as AppNavTab)) {
                  setActiveTab(tab as AppNavTab);
                }
              }}
            />
          )}

          {activeTab === 'projects' && permissions.allowedTabs.includes('projects') && (
            <ProjectsWorkspace
              profile={profile}
              effectiveRole={effectiveRole}
              projects={projects}
              programs={programs}
              masterItems={masterItems}
              selectedProjectId={selectedProjectId}
              onSelectProject={setSelectedProjectId}
              onRefresh={handleRefresh}
              onNotify={notify}
            />
          )}

          {activeTab === 'assessment' && permissions.allowedTabs.includes('assessment') && (
            <AssessmentPortfolioView
              profile={profile}
              effectiveRole={effectiveRole}
              projects={projects}
              onNotify={notify}
            />
          )}

          {activeTab === 'operations' && permissions.allowedTabs.includes('operations') && (
            <OperationsAndCmsView
              profile={profile}
              effectiveRole={effectiveRole}
              portalConfig={portalConfig}
              serviceRecords={serviceRecords}
              masterItems={masterItems}
              programs={programs}
              cmsContents={cmsContents}
              requests={requests}
              users={users}
              onRefresh={handleRefresh}
              onNotify={notify}
              onOpenPublicPortal={() => setViewMode('public')}
            />
          )}

          {activeTab === 'blueprint' && permissions.allowedTabs.includes('blueprint') && (
            <HandoverBlueprintView />
          )}
        </main>
      </div>

      {/* Android Mobile-First Fixed Bottom Navigation Bar (Role-Filtered Royal Purple) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#1E0C3F]/96 backdrop-blur-md border-t border-[#7C3AED]/30 pb-safe shadow-[0_-8px_24px_-12px_rgba(24,10,51,0.5)]">
        <div className={`grid ${mobileGridClass} h-16 px-1`}>
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id !== 'projects') setSelectedProjectId(null);
                }}
                className={`min-h-[44px] my-1.5 mx-0.5 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#220E47] font-bold shadow-xs'
                    : 'text-[#DDD6FE] hover:text-white'
                }`}
              >
                <item.icon className={`w-4 h-4 ${active ? 'text-[#5B21B6]' : 'text-[#C4B5FD]'}`} />
                <span className="text-[10px] font-semibold tracking-tight leading-none">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Non-intrusive Toast */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 max-w-sm bg-[#220E47] text-white border border-[#7C3AED]/40 text-xs font-medium px-4 py-3 rounded-xl shadow-xl">
          {toast}
        </div>
      )}
      </div>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MovePlatformShell />
    </ErrorBoundary>
  );
}

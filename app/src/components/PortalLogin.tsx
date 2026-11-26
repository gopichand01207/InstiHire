import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  GraduationCap,
  Layers,
  Search,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import {
  ADMIN_DEMO_CREDENTIALS,
  authenticateAdmin,
  authenticateCompany,
  authenticatePoc,
  authenticateStudent,
  getCompanyCredentials,
} from '../engine/auth';
import { CompanyRole, PocAccount, PortalSession, StudentProfile } from '../types/placement';

export type LoginSection = 'student' | 'company' | 'poc' | 'admin';

interface PortalLoginProps {
  students: StudentProfile[];
  roles: CompanyRole[];
  pocs: PocAccount[];
  initialSection?: LoginSection;
  onLogin: (session: PortalSession) => void;
}

export const PortalLogin: React.FC<PortalLoginProps> = ({
  students = [],
  roles = [],
  pocs = [],
  initialSection = 'student',
  onLogin,
}) => {
  const [section, setSection] = useState<LoginSection>(initialSection);

  // Student form state
  const [studentIdInput, setStudentIdInput] = useState('ME19B089');
  const [studentPassword, setStudentPassword] = useState('iitm-placement');
  const [studentSearch, setStudentSearch] = useState('');
  const [studentError, setStudentError] = useState<string | null>(null);

  // Company form state
  const companyCreds = getCompanyCredentials(roles);
  const [companyInput, setCompanyInput] = useState(
    companyCreds[0]?.recruiterEmail ?? 'campus@groww.com'
  );
  const [companyCode, setCompanyCode] = useState(
    companyCreds[0]?.accessCode ?? 'GROWW2026'
  );
  const [companyError, setCompanyError] = useState<string | null>(null);

  // PoC form state
  const [pocEmail, setPocEmail] = useState(
    pocs[0]?.email ?? 'siddharth.poc@smail.iitm.ac.in'
  );
  const [pocPasscode, setPocPasscode] = useState(pocs[0]?.passcode ?? 'POC1-2026');
  const [pocError, setPocError] = useState<string | null>(null);

  // Admin form state
  const [adminEmail, setAdminEmail] = useState(ADMIN_DEMO_CREDENTIALS.email);
  const [adminPasscode, setAdminPasscode] = useState(ADMIN_DEMO_CREDENTIALS.passcode);
  const [adminError, setAdminError] = useState<string | null>(null);

  const handleStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = authenticateStudent(students, studentIdInput, studentPassword);
    if (res.error || !res.session) {
      setStudentError(res.error ?? 'Unable to sign in.');
      return;
    }
    setStudentError(null);
    onLogin(res.session);
  };

  const handleCompanySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = authenticateCompany(roles, companyInput, companyCode);
    if (res.error || !res.session) {
      setCompanyError(res.error ?? 'Unable to sign in.');
      return;
    }
    setCompanyError(null);
    onLogin(res.session);
  };

  const handlePocSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = authenticatePoc(pocEmail, pocPasscode, pocs);
    if (res.error || !res.session) {
      setPocError(res.error ?? 'Unable to sign in.');
      return;
    }
    setPocError(null);
    onLogin(res.session);
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = authenticateAdmin(adminEmail, adminPasscode);
    if (res.error || !res.session) {
      setAdminError(res.error ?? 'Unable to sign in.');
      return;
    }
    setAdminError(null);
    onLogin(res.session);
  };

  const filteredStudents = students.filter((s) => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.rollNumber.toLowerCase().includes(q) ||
      s.branch.toLowerCase().includes(q) ||
      s.degree.toLowerCase().includes(q)
    );
  });

  const navItems: Array<{
    id: LoginSection;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'student', label: 'Students', icon: <GraduationCap className="w-3.5 h-3.5" /> },
    { id: 'company', label: 'Company', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'poc', label: 'PoC Ops', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'admin', label: 'Admin', icon: <Shield className="w-3.5 h-3.5" /> },
  ];

  const sectionSubtitle: Record<LoginSection, string> = {
    student: 'Access your personalized placement timeline, unified Smail/Gmail inbox, and 1-click auto-fill.',
    company: 'Review eligible applicants, manage shortlists, post deadlines, and extend offers.',
    poc: 'Coordinate assigned companies and execute real-time One-Student-One-Offer cascades.',
    admin: 'Manage the master student directory, company JAFs, PoC desks, and system snapshots.',
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col">
      {/* Minimal Top Bar */}
      <header className="border-b border-zinc-200/80 bg-white/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-zinc-900">
              SyncPlacement
            </span>
            <span className="hidden sm:inline text-xs text-zinc-400">· IITM Placement</span>
          </div>

          <nav
            aria-label="Portal sections"
            className="inline-flex items-center rounded-lg bg-zinc-100 p-0.5 border border-zinc-200/70"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition inline-flex items-center gap-1.5 ${
                  section === item.id
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Main Centered Studio */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-5 py-10 sm:py-14 space-y-8">
        <div className="max-w-xl space-y-1.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            {section === 'student'
              ? 'Students Section'
              : section === 'company'
              ? 'Company & Recruiters'
              : section === 'poc'
              ? 'Placement Office PoC'
              : 'System Administration'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900">
            Sign in to {section === 'student' ? 'Student Portal' : section === 'company' ? 'Company Portal' : section === 'poc' ? 'PoC Ops Center' : 'Admin Console'}
          </h1>
          <p className="text-sm text-zinc-500 leading-relaxed">{sectionSubtitle[section]}</p>
        </div>

        {/* STUDENT SECTION */}
        {section === 'student' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleStudentSubmit}
              className="lg:col-span-5 rounded-xl border border-zinc-200 bg-white p-6 space-y-4"
            >
              {studentError && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {studentError}
                </div>
              )}

              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-zinc-700">Roll Number or Smail</span>
                <input
                  value={studentIdInput}
                  onChange={(e) => setStudentIdInput(e.target.value)}
                  placeholder="ME19B089"
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-400 transition"
                />
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-zinc-700">Password</span>
                <input
                  type="password"
                  value={studentPassword}
                  onChange={(e) => setStudentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-400 transition"
                />
              </label>

              <button
                type="submit"
                className="w-full rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium py-2.5 transition inline-flex items-center justify-center gap-1.5"
              >
                Continue as Student
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>

            <div className="lg:col-span-7 rounded-xl border border-zinc-200 bg-white overflow-hidden">
              <div className="px-4 py-3 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-700">
                  Quick Access · {students.length} Students
                </span>
                <div className="relative w-full sm:w-52">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2" />
                  <input
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search name, roll, branch..."
                    className="w-full rounded-md border border-zinc-200 bg-zinc-50 pl-8 pr-2.5 py-1 text-xs text-zinc-800 focus:bg-white focus:outline-none focus:border-zinc-400"
                  />
                </div>
              </div>

              <div className="divide-y divide-zinc-100 max-h-[340px] overflow-y-auto">
                {filteredStudents.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      onLogin({
                        role: 'student',
                        studentId: s.id,
                        loggedInAtIso: new Date().toISOString(),
                      })
                    }
                    className="w-full px-4 py-2.5 text-left hover:bg-zinc-50 transition flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-zinc-900 truncate">
                          {s.name}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-400">
                          {s.rollNumber}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {s.branch} · {s.degree} · {s.cgpa.toFixed(2)} CGPA
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      {s.placedRoleId && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                          {s.placedCompanyName}
                        </span>
                      )}
                      <ArrowRight className="w-3.5 h-3.5 text-zinc-300 group-hover:text-zinc-900 transition" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* COMPANY SECTION */}
        {section === 'company' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleCompanySubmit}
              className="lg:col-span-5 rounded-xl border border-zinc-200 bg-white p-6 space-y-4"
            >
              {companyError && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {companyError}
                </div>
              )}

              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-zinc-700">Recruiter Email or Company</span>
                <input
                  value={companyInput}
                  onChange={(e) => setCompanyInput(e.target.value)}
                  placeholder="campus@groww.com"
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-400 transition"
                />
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-zinc-700">Access Code</span>
                <input
                  type="password"
                  value={companyCode}
                  onChange={(e) => setCompanyCode(e.target.value)}
                  placeholder="GROWW2026"
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-400 transition"
                />
              </label>

              <button
                type="submit"
                className="w-full rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium py-2.5 transition inline-flex items-center justify-center gap-1.5"
              >
                Continue as Recruiter
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>

            <div className="lg:col-span-7 rounded-xl border border-zinc-200 bg-white overflow-hidden">
              <div className="px-4 py-3 border-b border-zinc-100 flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-700">
                  Participating Companies · {companyCreds.length}
                </span>
                <span className="text-[11px] text-zinc-400">1-click sign-in</span>
              </div>

              <div className="divide-y divide-zinc-100 max-h-[340px] overflow-y-auto">
                {companyCreds.map((cred) => {
                  const role = roles.find((r) => r.id === cred.roleId);
                  if (!role) return null;
                  return (
                    <button
                      key={cred.roleId}
                      type="button"
                      onClick={() =>
                        onLogin({
                          role: 'company',
                          roleId: cred.roleId,
                          companyName: cred.company,
                          recruiterEmail: cred.recruiterEmail,
                          loggedInAtIso: new Date().toISOString(),
                        })
                      }
                      className="w-full px-4 py-2.5 text-left hover:bg-zinc-50 transition flex items-center justify-between gap-3 group"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-zinc-900">
                            {cred.company}
                          </span>
                          <span className="text-[11px] text-zinc-500 truncate">
                            {cred.roleTitle}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-zinc-400">
                          {cred.recruiterEmail} · {cred.accessCode}
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2.5">
                        <span className="text-[11px] font-medium text-zinc-600">
                          {role.ctcTotal}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-zinc-300 group-hover:text-zinc-900 transition" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* POC SECTION */}
        {section === 'poc' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handlePocSubmit}
              className="lg:col-span-5 rounded-xl border border-zinc-200 bg-white p-6 space-y-4"
            >
              {pocError && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {pocError}
                </div>
              )}

              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-zinc-700">Coordinator Smail or Roll No</span>
                <input
                  value={pocEmail}
                  onChange={(e) => setPocEmail(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-900 font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
                />
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-zinc-700">Ops Passcode</span>
                <input
                  type="password"
                  value={pocPasscode}
                  onChange={(e) => setPocPasscode(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
                />
              </label>

              <button
                type="submit"
                className="w-full rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium py-2.5 transition inline-flex items-center justify-center gap-1.5"
              >
                Enter PoC Ops Center
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>

            <div className="lg:col-span-7 rounded-xl border border-zinc-200 bg-white overflow-hidden">
              <div className="px-4 py-3 border-b border-zinc-100 flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-700">
                  Placement PoCs · {pocs.length} Coordinators
                </span>
                <span className="text-[11px] text-zinc-400">1-click sign-in</span>
              </div>
              <div className="divide-y divide-zinc-100">
                {pocs.map((poc) => (
                  <button
                    key={poc.id}
                    type="button"
                    onClick={() =>
                      onLogin({
                        role: 'poc',
                        pocName: poc.name,
                        pocEmail: poc.email,
                        loggedInAtIso: new Date().toISOString(),
                      })
                    }
                    className="w-full px-4 py-2.5 text-left hover:bg-zinc-50 transition flex items-center justify-between gap-3 group"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-zinc-900">{poc.name}</span>
                        <span className="text-[11px] font-mono text-zinc-400">
                          {poc.rollNumber}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {poc.department} · {poc.assignedCompanies.join(', ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-zinc-400">
                        {poc.passcode}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-zinc-300 group-hover:text-zinc-900 transition" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ADMIN SECTION */}
        {section === 'admin' && (
          <div className="max-w-md rounded-xl border border-zinc-200 bg-white p-6 space-y-4">
            {adminError && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                {adminError}
              </div>
            )}

            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-zinc-700">Admin Email</span>
                <input
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-900 font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
                />
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-zinc-700">Master Passcode</span>
                <input
                  type="password"
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-sm text-zinc-900 font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
                />
              </label>

              <p className="text-[11px] text-zinc-400 font-mono">
                Demo: {ADMIN_DEMO_CREDENTIALS.email} / {ADMIN_DEMO_CREDENTIALS.passcode}
              </p>

              <button
                type="submit"
                className="w-full rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium py-2.5 transition inline-flex items-center justify-center gap-1.5"
              >
                Enter Admin Console
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
};

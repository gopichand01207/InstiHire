import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  MailWarning,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserPlus,
  Users,
  Workflow,
} from 'lucide-react';
import { getCompanyCredentials } from '../engine/auth';
import {
  Branch,
  CompanyRole,
  Degree,
  PlacementState,
  PlacementUpdate,
  StudentProfile,
} from '../types/placement';
import { PocResolutionTracker } from './PocResolutionTracker';
import { ChannelViewerIdentity } from './CompanyChannelPanel';

interface AdminConsoleProps {
  state: PlacementState;
  adminEmail: string;
  viewer?: ChannelViewerIdentity;
  onAddStudent: (student: StudentProfile) => void;
  onDeleteStudent: (studentId: string) => void;
  onAddCompanyRole: (role: CompanyRole) => void;
  onDeleteCompanyRole: (roleId: string) => void;
  onMarkPlaced: (studentId: string, winningRoleId: string) => void;
  onUndoCascade: () => void;
  onBroadcastUpdate: (update: PlacementUpdate) => void;
  onSendMessage?: (roleId: string, text: string, group?: import('../types/placement').DiscussionGroup) => void;
  onDispatchNotifications?: (logs: import('../types/placement').NotificationDispatchLog[]) => void;
  onResetDemo: () => void;
}

type AdminTab = 'students' | 'companies' | 'cascade' | 'system';

const ALL_BRANCHES: Branch[] = ['ME', 'CS', 'EE', 'CH', 'CE', 'MM', 'AE', 'ED'];
const ALL_DEGREES: Degree[] = ['B.Tech', 'Dual Degree', 'M.Tech'];

export const AdminConsole: React.FC<AdminConsoleProps> = ({
  state,
  adminEmail,
  viewer = { id: adminEmail, name: 'System Admin', role: 'admin' },
  onAddStudent,
  onDeleteStudent,
  onAddCompanyRole,
  onDeleteCompanyRole,
  onMarkPlaced,
  onUndoCascade,
  onBroadcastUpdate,
  onSendMessage,
  onDispatchNotifications,
  onResetDemo,
}) => {
  const [tab, setTab] = useState<AdminTab>('students');

  // New Student Form
  const [rollNumber, setRollNumber] = useState('');
  const [studentName, setStudentName] = useState('');
  const [branch, setBranch] = useState<Branch>('CS');
  const [degree, setDegree] = useState<Degree>('B.Tech');
  const [cgpa, setCgpa] = useState('8.40');
  const [gmail, setGmail] = useState('');
  const [phone, setPhone] = useState('');
  const [studentToast, setStudentToast] = useState<string | null>(null);

  // New Company Role Form
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [ctcTotal, setCtcTotal] = useState('₹25.0 LPA');
  const [ctcFixed, setCtcFixed] = useState('₹18.0 LPA Base');
  const [location, setLocation] = useState('Bengaluru');
  const [minCgpa, setMinCgpa] = useState('7.0');
  const [allBranchesOpen, setAllBranchesOpen] = useState(true);
  const [selectedBranches, setSelectedBranches] = useState<Branch[]>(['CS', 'EE', 'ME']);
  const [selectedDegrees, setSelectedDegrees] = useState<Degree[]>(['B.Tech', 'Dual Degree']);
  const [bondRequired, setBondRequired] = useState(false);
  const [bondDetails, setBondDetails] = useState('');
  const [externalFormUrl, setExternalFormUrl] = useState('');
  const [whatsAppGroupUrl, setWhatsAppGroupUrl] = useState('');
  const [companyToast, setCompanyToast] = useState<string | null>(null);

  const pocs = state.pocs ?? [];
  const placedCount = state.students.filter((s) => s.placedRoleId !== null).length;
  const spamAlertCount = state.emails.filter(
    (e) => e.inSpamFolder || e.account !== e.expectedAccount
  ).length;
  const companyCreds = getCompanyCredentials(state.roles);

  const handleCreateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRoll = rollNumber.trim().toUpperCase();
    const cleanName = studentName.trim();
    if (!cleanRoll || !cleanName) return;

    const id = cleanRoll.toLowerCase();
    if (state.students.some((s) => s.id === id)) {
      setStudentToast(`Student ${cleanRoll} already exists.`);
      return;
    }

    const newStudent: StudentProfile = {
      id,
      rollNumber: cleanRoll,
      placementCode: `Y/PR/11/${branch}/26/${cleanRoll.slice(-3)}`,
      name: cleanName,
      branch,
      degree,
      cgpa: Math.min(10, Math.max(0, parseFloat(cgpa) || 7.5)),
      smail: `${id}@smail.iitm.ac.in`,
      gmail: gmail.trim() || `${id}@gmail.com`,
      alternateEmail: gmail.trim() || `${id}@gmail.com`,
      phone: phone.trim() || '+91 98400 00000',
      dob: '01/01/2003',
      gender: 'Male',
      pincode: '600036',
      tenthPct: '95.0%',
      twelfthPct: '95.0%',
      jeeAdvRank: '1500',
      skills: ['Problem Solving', 'Python', 'SQL'],
      internships: 'Added via System Admin Console',
      projectsSummary: 'Campus Technical Project',
      resumeUrl: `https://placement.iitm.ac.in/resumes/${cleanRoll}_Master.pdf`,
      placedRoleId: null,
      placedCompanyName: null,
    };

    onAddStudent(newStudent);
    setRollNumber('');
    setStudentName('');
    setGmail('');
    setPhone('');
    setStudentToast(`Registered ${cleanName} (${cleanRoll}). Student can now sign in.`);
    setTimeout(() => setStudentToast(null), 3000);
  };

  const toggleDegree = (deg: Degree) => {
    setSelectedDegrees((prev) =>
      prev.includes(deg) ? prev.filter((d) => d !== deg) : [...prev, deg]
    );
  };

  const toggleBranch = (br: Branch) => {
    setSelectedBranches((prev) =>
      prev.includes(br) ? prev.filter((b) => b !== br) : [...prev, br]
    );
  };

  const handleCreateCompany = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCo = companyName.trim();
    const cleanRole = roleTitle.trim();
    if (!cleanCo || !cleanRole) return;

    const slug = cleanCo.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'company';
    const id = `${slug}-${Date.now().toString().slice(-4)}`;

    const newRole: CompanyRole = {
      id,
      company: cleanCo,
      roleTitle: cleanRole,
      ctcTotal: ctcTotal.trim() || '₹20.0 LPA',
      ctcFixed: ctcFixed.trim() || '₹16.0 LPA Base',
      location: location.trim() || 'Bengaluru',
      eligibleBranches: allBranchesOpen
        ? ['ALL']
        : selectedBranches.length > 0
        ? selectedBranches
        : ['ALL'],
      eligibleDegrees: selectedDegrees.length > 0 ? selectedDegrees : ['B.Tech'],
      minCgpa: Math.min(10, Math.max(0, parseFloat(minCgpa) || 7.0)),
      applicationSteps: [
        '1. Apply on IITM Placement Portal',
        externalFormUrl.trim() ? '2. Complete External Form Link' : '2. Attend Pre-Placement Talk',
      ],
      jdSummary: `Registered by Placement System Admin (${adminEmail}).`,
      profileInstructions: bondRequired
        ? bondDetails.trim() || 'Service contract applies.'
        : 'Standard IITM placement drive guidelines apply.',
      gforms: [],
      jobDetails: {
        offerType: 'Domestic',
        profileNature: 'Campus Placement Drive',
        bondRequired,
        bondDetails: bondRequired ? bondDetails.trim() || 'Service bond applies' : undefined,
        medicalTestRequired: false,
        externalFormUrl: externalFormUrl.trim() || undefined,
        whatsAppGroupUrl: whatsAppGroupUrl.trim() || undefined,
        interviewMode: 'Hybrid',
        groupDiscussion: false,
        testRequirements: `CGPA: ${parseFloat(minCgpa) || 7.0} and above`,
      },
    };

    onAddCompanyRole(newRole);
    setCompanyName('');
    setRoleTitle('');
    setBondRequired(false);
    setBondDetails('');
    setExternalFormUrl('');
    setWhatsAppGroupUrl('');
    setCompanyToast(
      `Added ${cleanCo} — ${cleanRole}. Company login: campus@${slug}.com / ${slug.toUpperCase()}2026`
    );
    setTimeout(() => setCompanyToast(null), 4500);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'syncplacement-system-snapshot.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Minimal Admin Header + Metrics Strip */}
      <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
        <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-zinc-900">
                <Shield className="w-3.5 h-3.5 text-zinc-500" />
                System Admin Console
              </span>
              <span className="text-zinc-300">·</span>
              <span className="font-mono text-zinc-400">{adminEmail}</span>
            </div>
            <p className="text-xs text-zinc-500">
              Manage students, onboard companies &amp; JAFs, oversee PoC desks, and audit One-Student-One-Offer cascades.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-100">
          <div className="px-5 py-3">
            <div className="text-[11px] text-zinc-400 font-medium">Students</div>
            <div className="text-xl font-semibold text-zinc-900 mt-0.5">{state.students.length}</div>
          </div>
          <div className="px-5 py-3">
            <div className="text-[11px] text-zinc-400 font-medium">Companies</div>
            <div className="text-xl font-semibold text-zinc-900 mt-0.5">{state.roles.length}</div>
          </div>
          <div className="px-5 py-3">
            <div className="text-[11px] text-zinc-400 font-medium">PoC Desks ({placedCount} Placed)</div>
            <div className="text-xl font-semibold text-zinc-900 mt-0.5">{pocs.length}</div>
          </div>
          <div className="px-5 py-3">
            <div className="text-[11px] text-zinc-400 font-medium">Admin</div>
            <div className="text-xl font-semibold text-zinc-900 mt-0.5">1</div>
          </div>
        </div>
      </div>

      {/* Admin Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('students')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition ${
            tab === 'students'
              ? 'bg-zinc-900 text-white'
              : 'bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Students ({state.students.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('companies')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition ${
            tab === 'companies'
              ? 'bg-zinc-900 text-white'
              : 'bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          Companies ({state.roles.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('cascade')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition ${
            tab === 'cascade'
              ? 'bg-zinc-900 text-white'
              : 'bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <Workflow className="w-3.5 h-3.5" />
          Cascades &amp; Broadcasts
        </button>
        <button
          type="button"
          onClick={() => setTab('system')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition ${
            tab === 'system'
              ? 'bg-zinc-900 text-white'
              : 'bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <MailWarning className="w-3.5 h-3.5" />
          PoCs, Audit &amp; Backup
        </button>
      </div>

      {/* TAB 1: Manage Students */}
      {tab === 'students' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateStudent}
            className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-indigo-600" />
              Register New Student
            </h3>
            {studentToast && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{studentToast}</span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Roll Number *</span>
                <input
                  required
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="CS22B009"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">CGPA *</span>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  value={cgpa}
                  onChange={(e) => setCgpa(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Full Name *</span>
              <input
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Student Full Name"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Branch</span>
                <select
                  value={branch}
                  onChange={(e) => setBranch(e.target.value as Branch)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                >
                  {ALL_BRANCHES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Degree</span>
                <select
                  value={degree}
                  onChange={(e) => setDegree(e.target.value as Degree)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                >
                  {ALL_DEGREES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Personal Gmail</span>
              <input
                type="email"
                value={gmail}
                onChange={(e) => setGmail(e.target.value)}
                placeholder="student@gmail.com"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Phone Number</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98400 12345"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 transition inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Student to Portal
            </button>
          </form>

          <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Registered Student Directory ({state.students.length})
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Student</th>
                    <th className="px-3 py-2 font-semibold">Academic</th>
                    <th className="px-3 py-2 font-semibold">Identities</th>
                    <th className="px-3 py-2 font-semibold">Offer Status</th>
                    <th className="px-3 py-2 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.students.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5">
                        <div className="font-bold text-slate-900">{s.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">{s.rollNumber}</div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {s.branch} · {s.degree} · <strong>{s.cgpa.toFixed(2)}</strong>
                      </td>
                      <td className="px-3 py-2.5 text-[11px] font-mono text-slate-500">
                        <div>{s.smail}</div>
                        <div>{s.gmail}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        {s.placedRoleId ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            Placed @ {s.placedCompanyName}
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            Active Pool
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={state.students.length <= 1}
                          onClick={() => onDeleteStudent(s.id)}
                          title="Remove student"
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Manage Companies & JAFs */}
      {tab === 'companies' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateCompany}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" />
              Onboard New Company / JAF
            </h3>
            {companyToast && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-emerald-800">
                {companyToast}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Company Name *</span>
                <input
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g., Stripe"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Role Designation *</span>
                <input
                  required
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="Software Engineer"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">CTC Total</span>
                <input
                  value={ctcTotal}
                  onChange={(e) => setCtcTotal(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Fixed / Base CTC</span>
                <input
                  value={ctcFixed}
                  onChange={(e) => setCtcFixed(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Min CGPA</span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  value={minCgpa}
                  onChange={(e) => setMinCgpa(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Location</span>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">Eligible Branches</span>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-indigo-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allBranchesOpen}
                    onChange={(e) => setAllBranchesOpen(e.target.checked)}
                  />
                  Open to ALL Branches
                </label>
              </div>
              {!allBranchesOpen && (
                <div className="flex flex-wrap gap-1.5">
                  {ALL_BRANCHES.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => toggleBranch(b)}
                      className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                        selectedBranches.includes(b)
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="font-semibold text-slate-700">Eligible Degrees</span>
              <div className="flex flex-wrap gap-1.5">
                {ALL_DEGREES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDegree(d)}
                    className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                      selectedDegrees.includes(d)
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bondRequired}
                  onChange={(e) => setBondRequired(e.target.checked)}
                />
                Requires Service Bond / Contract
              </label>
              {bondRequired && (
                <input
                  value={bondDetails}
                  onChange={(e) => setBondDetails(e.target.value)}
                  placeholder="e.g., 2-year service agreement"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={externalFormUrl}
                onChange={(e) => setExternalFormUrl(e.target.value)}
                placeholder="External GForm URL (optional)"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
              <input
                value={whatsAppGroupUrl}
                onChange={(e) => setWhatsAppGroupUrl(e.target.value)}
                placeholder="WhatsApp Link (optional)"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 transition inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Publish Company Drive &amp; Generate Login
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Active Companies &amp; Recruiter Credentials ({state.roles.length})
            </h3>
            <div className="space-y-2.5">
              {state.roles.map((r) => {
                const cred = companyCreds.find((c) => c.roleId === r.id);
                return (
                  <div
                    key={r.id}
                    className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">{r.company}</span>
                        <span className="text-slate-600">{r.roleTitle}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {r.ctcTotal}
                        </span>
                        {r.jobDetails?.bondRequired && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                            Bond
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Min CGPA: {r.minCgpa.toFixed(1)} · Branches: {r.eligibleBranches.join(', ')} ·{' '}
                        Degrees: {r.eligibleDegrees.join(', ')}
                      </div>
                      {cred && (
                        <div className="text-[11px] font-mono text-indigo-700">
                          Recruiter Login: {cred.recruiterEmail} · Code: {cred.accessCode}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={state.roles.length <= 1}
                      onClick={() => onDeleteCompanyRole(r.id)}
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: One-Offer Cascade & Broadcasts */}
      {tab === 'cascade' && (
        <PocResolutionTracker
          state={state}
          viewer={viewer}
          onMarkPlaced={onMarkPlaced}
          onUndoCascade={onUndoCascade}
          onBroadcastUpdate={onBroadcastUpdate}
          onSendMessage={onSendMessage}
          onDispatchNotifications={onDispatchNotifications}
        />
      )}

      {/* TAB 4: Audit, Cross-Identity Spam & Backup */}
      {tab === 'system' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Cross-Identity Email Monitor ({spamAlertCount} Spam / Mismatch Alerts)
            </h3>
            <div className="space-y-2">
              {state.emails.map((em) => {
                const student = state.students.find((s) => s.id === em.studentId);
                const flagged = em.inSpamFolder || em.account !== em.expectedAccount;
                return (
                  <div
                    key={em.id}
                    className={`rounded-lg border p-3 text-xs ${
                      flagged ? 'border-rose-200 bg-rose-50/50' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {student?.name ?? em.studentId} · {em.company}
                      </span>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {em.account} {em.inSpamFolder ? '(SPAM RESCUED)' : ''}
                      </span>
                    </div>
                    <div className="text-slate-600 mt-0.5">{em.subject}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                Active PoC Roster ({pocs.length} Coordinators)
              </h3>
              <div className="space-y-2">
                {pocs.map((poc) => (
                  <div
                    key={poc.id}
                    className="rounded-lg border border-slate-200 p-2.5 text-xs flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {poc.name} ({poc.rollNumber})
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {poc.department} · {poc.assignedCompanies.join(', ')}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                      {poc.passcode}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">System Snapshot &amp; Reset</h3>
            <p className="text-xs text-slate-600">
              Export the entire placement database (students, JAFs, updates, email alerts, pipelines, and cascade audit history) or restore defaults.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2.5 transition"
              >
                <Download className="w-3.5 h-3.5" />
                Export System Snapshot (JSON)
              </button>
              <button
                type="button"
                onClick={onResetDemo}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold py-2.5 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Entire System to Initial State
              </button>
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

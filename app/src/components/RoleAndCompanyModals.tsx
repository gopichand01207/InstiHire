import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import { formatYearlyBase, parseLpaValue } from '../engine/companySort';
import { extractVaultValue } from './DataVaultAndGForm';
import {
  CompanyRole,
  GFormTemplate,
  SalaryBreakdownRow,
  StudentProfile,
} from '../types/placement';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  onClose,
  children,
  footer,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] rounded-2xl border border-zinc-200 bg-white shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Floating Flashcard Header */}
        <div className="px-6 py-4 border-b border-zinc-200/80 flex items-start justify-between gap-4 bg-white">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-zinc-900 truncate">{title}</h2>
            {subtitle && (
              <p className="text-xs text-zinc-500 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="shrink-0 w-8 h-8 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-600 hover:text-zinc-900 flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-[#FAFAFA] space-y-5">
          {children}
        </div>

        {/* Optional Footer */}
        {footer && (
          <div className="px-6 py-3.5 border-t border-zinc-200/80 bg-white flex flex-wrap items-center justify-between gap-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

interface DegreeEntry {
  degree: string;
  branches: string[];
}

function parseProgramEntry(raw: string): DegreeEntry {
  const match = raw.match(/^(.*?)\s*\((.*)\)\s*$/);
  if (!match) {
    return { degree: raw.trim(), branches: ['All'] };
  }
  const branches = match[2]
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean);
  return { degree: match[1].trim(), branches: branches.length > 0 ? branches : ['All'] };
}

function resolveAdditionalProfileInfo(role: CompanyRole): {
  undergraduate: DegreeEntry[];
  postgraduate: DegreeEntry[];
  doctorate: DegreeEntry[];
} {
  const explicit = role.jobDetails?.eligibleProgramsDetail;
  if (explicit) {
    return {
      undergraduate: (explicit.undergraduate ?? []).map(parseProgramEntry),
      postgraduate: (explicit.postgraduate ?? []).map(parseProgramEntry),
      doctorate: (explicit.doctorate ?? []).map(parseProgramEntry),
    };
  }

  const branchLabel =
    role.eligibleBranches[0] === 'ALL'
      ? ['All']
      : (role.eligibleBranches as string[]);

  const undergraduate: DegreeEntry[] = [];
  const postgraduate: DegreeEntry[] = [];
  for (const deg of role.eligibleDegrees) {
    if (deg === 'B.Tech' || deg === 'Dual Degree') {
      undergraduate.push({ degree: deg, branches: branchLabel });
    } else if (deg === 'M.Tech') {
      postgraduate.push({ degree: 'M.Tech / M.S', branches: branchLabel });
    }
  }

  return { undergraduate, postgraduate, doctorate: [] };
}

function resolveSalaryRows(role: CompanyRole): SalaryBreakdownRow[] {
  const explicit = role.jobDetails?.salaryBreakdown;
  if (explicit && explicit.length > 0) return explicit;

  const ctcAnnual = Math.round(parseLpaValue(role.ctcTotal) * 100000);
  const baseAnnual = Math.round(parseLpaValue(role.ctcFixed) * 100000) || ctcAnnual;
  const fixedMonthlyPay = Math.round(baseAnnual / 12);
  const programMap: Record<string, string> = {
    'B.Tech': 'B.TECH',
    'Dual Degree': 'DUAL DEGREE',
    'M.Tech': 'M.TECH / M.S',
  };

  return role.eligibleDegrees.map((deg) => ({
    program: programMap[deg] ?? deg.toUpperCase(),
    ctcAnnual,
    grossTaxableAnnual: baseAnnual,
    fixedMonthlyPay,
    includesAllowance: false,
    esopsInfo: role.ctcFixed.toLowerCase().includes('esop') ? 'Included in CTC' : undefined,
    oneTimeAllowanceIncluded: role.ctcFixed.toLowerCase().includes('bonus'),
  }));
}

interface ProfileJafModalProps {
  role: CompanyRole;
  isEligible: boolean;
  isApplied: boolean;
  onClose: () => void;
  onSwitchToCompany: () => void;
  onApply?: () => void;
}

export const ProfileJafModal: React.FC<ProfileJafModalProps> = ({
  role,
  isEligible,
  isApplied,
  onClose,
  onSwitchToCompany,
  onApply,
}) => {
  const details = role.jobDetails;
  const programGroups = resolveAdditionalProfileInfo(role);
  const salaryRows = resolveSalaryRows(role);
  const externalLink = details?.externalFormUrl ?? role.overview?.websiteUrl;

  return (
    <ModalShell
      title={`${role.company} - ${role.roleTitle}`}
      subtitle={`${role.ctcTotal} · Yearly Base ${formatYearlyBase(role.ctcFixed)} · ${role.location}`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onSwitchToCompany}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900 underline underline-offset-2"
          >
            <Building2 className="w-3.5 h-3.5" />
            About {role.company} &amp; How It Works
          </button>

          <div className="flex items-center gap-2">
            {isEligible && !isApplied && onApply && (
              <button
                type="button"
                onClick={() => {
                  onApply();
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-3.5 py-2 transition"
              >
                Apply Now
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 px-3.5 py-2 transition"
            >
              Close
            </button>
          </div>
        </>
      }
    >
      <div className="rounded-xl border border-zinc-200 bg-white p-6 space-y-6">
        {/* 1. Job Details */}
        <section className="space-y-4">
          <div className="text-xs font-semibold text-indigo-600 border-b border-zinc-100 pb-2">
            Job Details
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3.5 text-xs">
            <div>
              <span className="text-zinc-500">Job Designation Offered : </span>
              <span className="font-semibold text-zinc-900">{role.roleTitle}</span>
            </div>
            <div>
              <span className="text-zinc-500">Type of Offer : </span>
              <span className="font-semibold text-zinc-900">
                {details?.offerType ?? 'Domestic'}
              </span>
            </div>

            <div>
              <span className="text-zinc-500">Nature of Profile : </span>
              <span className="font-semibold text-zinc-900">
                {details?.profileNature ?? role.profileCategory ?? 'General'}
              </span>
            </div>
            <div>
              <span className="text-zinc-500">Job Location : </span>
              <span className="font-semibold text-zinc-900">{role.location}</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-zinc-500">Job Description Path : </span>
              {details?.jdPathUrl ? (
                <a
                  href={details.jdPathUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-700 font-medium"
                  title="Download JD"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>JD PDF</span>
                </a>
              ) : (
                <span className="font-semibold text-zinc-900 inline-flex items-center gap-1">
                  <Download className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Portal JD</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-500">PPT Material : </span>
              {details?.pptMaterialUrl ? (
                <a
                  href={details.pptMaterialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-700 font-medium"
                  title="Download PPT Deck"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Deck</span>
                </a>
              ) : (
                <span className="font-semibold text-zinc-700">-</span>
              )}
            </div>

            <div>
              <span className="text-zinc-500">Are students required to sign a bond? : </span>
              <span className="font-semibold text-zinc-900">
                {details?.bondRequired ? 'Yes' : 'No'}
              </span>
              {details?.bondRequired && details.bondDetails && (
                <p className="text-[11px] text-amber-800 mt-0.5">{details.bondDetails}</p>
              )}
            </div>
            <div>
              <span className="text-zinc-500">
                Are the students required to undergo any medical tests? :{' '}
              </span>
              <span className="font-semibold text-zinc-900">
                {details?.medicalTestRequired ? 'Yes' : 'No'}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 text-xs pt-1">
            <div>
              <span className="text-zinc-500">Job Description : </span>
              <span className="text-zinc-800">{role.jdSummary}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-zinc-500">External Link :</span>
              {externalLink ? (
                <a
                  href={externalLink}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-zinc-900 hover:text-indigo-600 hover:underline inline-flex items-center gap-1 break-all"
                >
                  {externalLink}
                  <ExternalLink className="w-3 h-3 shrink-0 text-zinc-400" />
                </a>
              ) : (
                <span className="font-semibold text-zinc-700">-</span>
              )}
            </div>
          </div>
        </section>

        {/* 2. Selection Process */}
        <section className="space-y-3.5 pt-2 border-t border-zinc-100">
          <div className="text-xs font-semibold text-indigo-600 border-b border-zinc-100 pb-2">
            Selection Process
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <span className="text-zinc-500">Mode Of Interview : </span>
              <span className="font-semibold text-zinc-900">
                {details?.interviewMode ?? 'Hybrid'}
              </span>
            </div>
            <div>
              <span className="text-zinc-500">PPT Schedule : </span>
              <span className="font-semibold text-zinc-900">
                {role.pptSchedule && role.pptSchedule !== '-'
                  ? `Yes - ${role.pptSchedule}`
                  : 'No'}
              </span>
            </div>
            <div>
              <span className="text-zinc-500">Group Discussion : </span>
              <span className="font-semibold text-zinc-900">
                {details?.groupDiscussion
                  ? role.gdSchedule && role.gdSchedule !== 'No'
                    ? `Yes (${role.gdSchedule})`
                    : 'Yes'
                  : 'No'}
              </span>
            </div>
            <div>
              <span className="text-zinc-500">Test Schedule : </span>
              <span className="font-semibold text-zinc-900">
                {role.testSchedule && role.testSchedule !== 'No' ? role.testSchedule : '-'}
              </span>
            </div>
            <div>
              <span className="text-zinc-500">Test Requirements : </span>
              <span className="font-semibold text-zinc-900">
                {details?.testRequirements ?? role.profileInstructions}
              </span>
            </div>
            <div>
              <span className="text-zinc-500">Interview Schedule : </span>
              <span className="font-semibold text-zinc-900">
                {role.interviewSchedule ?? '-'}
              </span>
            </div>
          </div>
        </section>

        {/* 3. Additional Profile Information */}
        <section className="space-y-3.5 pt-2 border-t border-zinc-100">
          <div className="text-xs font-semibold text-indigo-600 border-b border-zinc-100 pb-2 flex items-center justify-between gap-2">
            <span>Additional Profile Information</span>
            <span className="text-[11px] font-medium text-zinc-500">
              Min CGPA: {role.minCgpa.toFixed(2)}+
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
            {programGroups.undergraduate.length > 0 && (
              <div className="space-y-2">
                <div className="font-semibold text-zinc-900">Under Graduate Degree</div>
                <div className="space-y-2">
                  {programGroups.undergraduate.map((entry) => (
                    <div key={entry.degree}>
                      <div className="font-semibold text-zinc-800">{entry.degree}</div>
                      <ul className="text-zinc-600 mt-0.5 space-y-0.5 pl-3 list-disc">
                        {entry.branches.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {programGroups.postgraduate.length > 0 && (
              <div className="space-y-2">
                <div className="font-semibold text-zinc-900">Post Graduate Degree</div>
                <div className="space-y-2">
                  {programGroups.postgraduate.map((entry) => (
                    <div key={entry.degree}>
                      <div className="font-semibold text-zinc-800">{entry.degree}</div>
                      <ul className="text-zinc-600 mt-0.5 space-y-0.5 pl-3 list-disc">
                        {entry.branches.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {programGroups.doctorate.length > 0 && (
              <div className="space-y-2">
                <div className="font-semibold text-zinc-900">Doctorate</div>
                <div className="space-y-2">
                  {programGroups.doctorate.map((entry) => (
                    <div key={entry.degree}>
                      <div className="font-semibold text-zinc-800">{entry.degree}</div>
                      <ul className="text-zinc-600 mt-0.5 space-y-0.5 pl-3 list-disc">
                        {entry.branches.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 4. Salary Information */}
        <section className="space-y-3 pt-2 border-t border-zinc-100">
          <div className="text-xs font-semibold text-indigo-600 border-b border-zinc-100 pb-2">
            Salary Information
          </div>

          <div className="text-xs">
            <span className="text-zinc-500">Currency Type : </span>
            <span className="font-semibold text-zinc-900">
              {details?.currencyType ?? 'INR'}
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-zinc-200">
            <table className="min-w-full text-left text-xs">
              <thead className="bg-zinc-50 text-[11px] text-zinc-600 border-b border-zinc-200">
                <tr>
                  <th className="px-3 py-2 font-semibold whitespace-nowrap">Programs</th>
                  <th className="px-3 py-2 font-semibold whitespace-nowrap">
                    CTC *
                    <div className="font-normal text-[10px] text-zinc-400">(Annual Income)</div>
                  </th>
                  <th className="px-3 py-2 font-semibold whitespace-nowrap">
                    Gross Taxable *
                    <div className="font-normal text-[10px] text-zinc-400">(Annual Income)</div>
                  </th>
                  <th className="px-3 py-2 font-semibold whitespace-nowrap">
                    Fixed Basic pay *
                    <div className="font-normal text-[10px] text-zinc-400">(Monthly Income)</div>
                  </th>
                  <th className="px-3 py-2 font-semibold min-w-[120px]">
                    Does Fixed Basic Pay include Allowance?
                  </th>
                  <th className="px-3 py-2 font-semibold min-w-[110px]">
                    ESOPS Information
                  </th>
                  <th className="px-3 py-2 font-semibold min-w-[125px]">
                    Does the CTC include a One-Time Allowance?
                  </th>
                  <th className="px-3 py-2 font-semibold min-w-[150px]">
                    Other Information
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {salaryRows.map((row) => (
                  <tr key={row.program} className="align-top hover:bg-zinc-50/50">
                    <td className="px-3 py-2.5 font-medium text-zinc-900 whitespace-nowrap">
                      {row.program}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-zinc-900 whitespace-nowrap tabular-nums">
                      {row.ctcAnnual}
                    </td>
                    <td className="px-3 py-2.5 text-zinc-700 whitespace-nowrap tabular-nums">
                      {row.grossTaxableAnnual}
                    </td>
                    <td className="px-3 py-2.5 text-zinc-700 whitespace-nowrap tabular-nums">
                      {row.fixedMonthlyPay}
                    </td>
                    <td className="px-3 py-2.5 text-zinc-700 lowercase">
                      {row.includesAllowance ? 'yes' : 'no'}
                    </td>
                    <td className="px-3 py-2.5 text-zinc-600 text-[11px]">
                      {row.esopsInfo ?? ''}
                    </td>
                    <td className="px-3 py-2.5 text-zinc-700 lowercase">
                      {row.oneTimeAllowanceIncluded
                        ? row.joiningBonus
                          ? `yes (₹${row.joiningBonus.toLocaleString('en-IN')})`
                          : 'yes'
                        : 'no'}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-zinc-500">
                      {row.notes ?? ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </ModalShell>
  );
};

interface CompanyBriefModalProps {
  role: CompanyRole;
  isEligible: boolean;
  isApplied: boolean;
  onClose: () => void;
  onSwitchToJaf: () => void;
  onApply?: () => void;
}

export const CompanyBriefModal: React.FC<CompanyBriefModalProps> = ({
  role,
  isEligible,
  isApplied,
  onClose,
  onSwitchToJaf,
  onApply,
}) => {
  const ov = role.overview;

  return (
    <ModalShell
      title={role.company}
      subtitle={
        ov
          ? `${ov.sector} · ${ov.stageAndScale} · HQ: ${ov.headquarters}`
          : `${role.profileCategory ?? 'Campus Recruiter'} · ${role.location}`
      }
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onSwitchToJaf}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900 underline underline-offset-2"
          >
            <FileText className="w-3.5 h-3.5" />
            View Role JAF ({role.roleTitle})
          </button>

          <div className="flex items-center gap-2">
            {isEligible && !isApplied && onApply && (
              <button
                type="button"
                onClick={() => {
                  onApply();
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-3.5 py-2 transition"
              >
                Apply to {role.company}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 px-3.5 py-2 transition"
            >
              Close
            </button>
          </div>
        </>
      }
    >
      {/* Tagline & Snapshot */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
              <Compass className="w-3.5 h-3.5 text-zinc-400" />
              Company Overview
            </div>
            <p className="text-sm font-medium text-zinc-900">
              {ov?.tagline ?? role.jdSummary}
            </p>
          </div>
          {ov?.websiteUrl && (
            <a
              href={ov.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 border border-zinc-200 rounded-lg px-2.5 py-1"
            >
              Website
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-zinc-100 text-xs">
          <div>
            <div className="text-[11px] text-zinc-400">Role Offered</div>
            <div className="font-medium text-zinc-900 mt-0.5">{role.roleTitle}</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-400">CTC / Yearly Base</div>
            <div className="font-medium text-zinc-900 mt-0.5">
              {role.ctcTotal} · {formatYearlyBase(role.ctcFixed)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-400">Location</div>
            <div className="font-medium text-zinc-900 mt-0.5 inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 text-zinc-400" />
              {role.location}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-400">Interview Date</div>
            <div className="font-medium text-zinc-900 mt-0.5">
              {role.interviewSchedule ?? 'TBD'}
            </div>
          </div>
        </div>
      </div>

      {/* How the Company Works */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            How {role.company} Works &amp; Core Business
          </h3>
          <p className="text-xs text-zinc-700 leading-relaxed">
            {ov?.howItWorks ?? role.jdSummary}
          </p>
        </div>

        <div className="pt-3 border-t border-zinc-100 space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-zinc-400" />
            What They Look For in Candidates
          </h3>
          <p className="text-xs text-zinc-700 leading-relaxed">
            {ov?.whatTheyLookFor ?? role.profileInstructions}
          </p>
        </div>

        <div className="pt-3 border-t border-zinc-100 space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Work Culture, Perks &amp; Watch-Outs Before Applying
          </h3>
          <p className="text-xs text-zinc-700 leading-relaxed">
            {ov?.workCultureAndWatchouts ?? role.profileInstructions}
          </p>
        </div>

        {role.jobDetails?.bondRequired && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 flex items-start gap-2 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>Bond / Contract Notice:</strong>{' '}
              {role.jobDetails.bondDetails ?? 'Service agreement applies.'}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

interface QuickFillGFormModalProps {
  role: CompanyRole;
  form: GFormTemplate;
  student: StudentProfile;
  onClose: () => void;
  onSubmitForm: (formId: string, roleId: string) => void;
}

export const QuickFillGFormModal: React.FC<QuickFillGFormModalProps> = ({
  role,
  form,
  student,
  onClose,
  onSubmitForm,
}) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [autoFilledCount, setAutoFilledCount] = useState<number>(0);
  const [submitted, setSubmitted] = useState(false);

  const redundantCount = form.questions.filter((q) => Boolean(q.vaultKey)).length;

  const handleAutoFill = () => {
    const next: Record<string, string> = { ...answers };
    let count = 0;
    for (const q of form.questions) {
      if (q.vaultKey) {
        next[q.id] = extractVaultValue(student, q.vaultKey);
        count += 1;
      }
    }
    setAnswers(next);
    setAutoFilledCount(count);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitForm(form.id, role.id);
    setSubmitted(true);
  };

  return (
    <ModalShell
      title={`${role.company} · Quick-Fill GForm`}
      subtitle={`${form.formTitle} · Due ${form.dueLabel}`}
      onClose={onClose}
      footer={
        <>
          <span className="text-[11px] text-zinc-500">
            After submitting, check the box manually in Essentials to mark complete.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 px-3.5 py-2 transition"
          >
            Close
          </button>
        </>
      }
    >
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3">
          <div>
            <div className="text-xs font-semibold text-zinc-900">{form.formTitle}</div>
            <div className="text-[11px] text-zinc-500 mt-0.5">{form.purpose}</div>
          </div>

          <button
            type="button"
            onClick={handleAutoFill}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-3 py-2 transition shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            1-Click Auto-Fill ({redundantCount} Vault Fields)
          </button>
        </div>

        {autoFilledCount > 0 && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Auto-filled <strong>{autoFilledCount}</strong> verified fields from your Data Vault. Review &amp; fill company-specific questions below.
            </span>
          </div>
        )}

        {submitted && (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-900 flex items-center justify-between gap-2">
            <span className="font-medium">
              Form submitted! Close this window and manually check the Essential checkbox in the table row.
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 text-[11px] font-medium shrink-0"
            >
              Done
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {form.questions.map((q) => {
            const val = answers[q.id] ?? '';
            const isCustom = !q.vaultKey;
            return (
              <label key={q.id} className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-zinc-700">
                    {q.label}
                    {q.required && <span className="text-rose-500 ml-0.5">*</span>}
                  </span>
                  {isCustom ? (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      Company-Specific
                    </span>
                  ) : (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-500">
                      Vault Auto-Fill
                    </span>
                  )}
                </div>
                <input
                  required={q.required}
                  value={val}
                  placeholder={
                    q.placeholder ??
                    (q.vaultKey ? 'Click 1-Click Auto-Fill above...' : 'Type your answer...')
                  }
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-400"
                />
              </label>
            );
          })}

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium px-4 py-2 transition"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              {submitted ? 'Submitted ✓' : 'Submit GForm'}
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
};

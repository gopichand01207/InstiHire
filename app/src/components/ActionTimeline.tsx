import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Search,
} from 'lucide-react';
import {
  CompanySortField,
  filterByCtcRange,
  formatYearlyBase,
  parseLpaValue,
  SortDirection,
  sortCompanyItems,
} from '../engine/companySort';
import { evaluateEligibility } from '../engine/eligibility';
import { computeStudentLedgerSummary, getRoleCreditCost } from '../engine/credits';
import { EnrichedUpdate, PartitionedFeed } from '../engine/feedSync';
import {
  CompanyEssentialItem,
  CompanyRole,
  CreditTransaction,
  GFormTemplate,
  PipelineEntry,
  PlacementUpdate,
  SourceChannel,
  StudentProfile,
} from '../types/placement';
import {
  CompanyBriefModal,
  ProfileJafModal,
  QuickFillGFormModal,
} from './RoleAndCompanyModals';

interface ActionTimelineProps {
  student: StudentProfile;
  feed: PartitionedFeed;
  roles?: CompanyRole[];
  pipeline?: PipelineEntry[];
  essentialChecks?: Record<string, boolean>;
  creditTransactions?: CreditTransaction[];
  onToggleEssentialCheck?: (roleId: string, essentialId: string) => void;
  onApplyRole?: (roleId: string) => void;
  onOpenUpdatesForRole?: (roleId: string) => void;
  onOpenCreditsLedger?: () => void;
  onToggleComplete: (updateId: string) => void;
  onOpenGForm: (gformId: string, updateId: string) => void;
  onJumpToInbox: () => void;
}

type DirectoryTab = 'open' | 'applied' | 'all';

const CHANNEL_LABEL: Record<SourceChannel, string> = {
  whatsapp: 'WhatsApp',
  portal: 'Portal',
  smail: 'Smail',
  gmail: 'Gmail',
};

function formatStageLabel(entry: PipelineEntry): string {
  switch (entry.stage) {
    case 'applied':
      return 'Applied';
    case 'shortlisted':
      return 'Shortlisted';
    case 'gd_scheduled':
      return 'GD Scheduled';
    case 'waitlisted':
      return `Waitlist #${entry.waitlistRank ?? 1}`;
    case 'placed':
      return 'Placed';
    case 'removed_one_offer':
      return 'Removed (One Offer)';
  }
}

function stageTone(stage: PipelineEntry['stage']): string {
  switch (stage) {
    case 'placed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'shortlisted':
    case 'gd_scheduled':
      return 'bg-zinc-900 text-white border-zinc-900';
    case 'waitlisted':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'removed_one_offer':
      return 'bg-zinc-100 text-zinc-400 border-zinc-200 line-through';
    default:
      return 'bg-zinc-100 text-zinc-700 border-zinc-200';
  }
}

function resolveEssentials(role: CompanyRole): CompanyEssentialItem[] {
  if (role.essentials && role.essentials.length > 0) {
    return role.essentials;
  }
  return [
    {
      id: 'default-reg',
      label: 'Portal Reg',
      gformId: role.gforms[0]?.id,
      url: role.jobDetails?.externalFormUrl,
    },
  ];
}

export const ActionTimeline: React.FC<ActionTimelineProps> = ({
  student,
  feed,
  roles = [],
  pipeline = [],
  essentialChecks = {},
  creditTransactions = [],
  onToggleEssentialCheck,
  onApplyRole,
  onOpenUpdatesForRole,
  onOpenCreditsLedger,
  onToggleComplete,
  onOpenGForm,
  onJumpToInbox,
}) => {
  const effectiveRoles: CompanyRole[] =
    roles.length > 0
      ? roles
      : Array.from(
          new Map(
            [...feed.actionRequired, ...feed.passiveInfo, ...feed.hiddenIneligible].map(
              (item) => [item.role.id, item.role]
            )
          ).values()
        );

  const lpaValues = effectiveRoles.map((r) => parseLpaValue(r.ctcTotal)).filter((n) => n > 0);
  const ctcBoundsMin = lpaValues.length > 0 ? Math.floor(Math.min(...lpaValues)) : 0;
  const ctcBoundsMax = lpaValues.length > 0 ? Math.ceil(Math.max(...lpaValues)) : 50;

  const [directoryTab, setDirectoryTab] = useState<DirectoryTab>('open');
  const [companySearch, setCompanySearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [ctcMin, setCtcMin] = useState<number>(ctcBoundsMin);
  const [ctcMax, setCtcMax] = useState<number>(ctcBoundsMax);
  const [sortField, setSortField] = useState<CompanySortField>('resume_deadline');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [activeModal, setActiveModal] = useState<{
    kind: 'company' | 'jaf';
    role: CompanyRole;
    isEligible: boolean;
    isApplied: boolean;
  } | null>(null);
  const [quickGForm, setQuickGForm] = useState<{
    role: CompanyRole;
    form: GFormTemplate;
  } | null>(null);
  const [submittedGFormIds, setSubmittedGFormIds] = useState<string[]>([]);

  useEffect(() => {
    setCtcMin((cur) => Math.max(ctcBoundsMin, Math.min(cur, ctcBoundsMax)));
    setCtcMax((cur) => Math.min(ctcBoundsMax, Math.max(cur, ctcBoundsMin)));
  }, [ctcBoundsMin, ctcBoundsMax]);

  const studentPipelineByRole = new Map<string, PipelineEntry>();
  for (const entry of pipeline) {
    if (entry.studentId === student.id) {
      studentPipelineByRole.set(entry.roleId, entry);
    }
  }

  const uniqueCategories = Array.from(
    new Set(
      effectiveRoles
        .map((r) => r.profileCategory ?? r.jobDetails?.profileNature ?? 'General')
        .filter(Boolean)
    )
  ).sort();

  const roleCatalog = effectiveRoles.map((role) => {
    const eligibility = evaluateEligibility(student, role);
    const pipelineEntry = studentPipelineByRole.get(role.id);
    const isApplied = Boolean(pipelineEntry);
    const essentials = resolveEssentials(role).map((ess) => ({
      ...ess,
      done: Boolean(essentialChecks[`${student.id}:${role.id}:${ess.id}`]),
    }));
    const hasMissedEssentials = isApplied && essentials.some((e) => !e.done);
    return {
      role,
      eligibility,
      pipelineEntry,
      isApplied,
      essentials,
      hasMissedEssentials,
    };
  });

  const openApplications = roleCatalog.filter(
    (item) => item.eligibility.eligible && !item.isApplied
  );
  const appliedCompanies = roleCatalog.filter((item) => item.isApplied);

  const missedCompaniesCount = appliedCompanies.filter(
    (item) => item.hasMissedEssentials
  ).length;

  const baseRows =
    directoryTab === 'open'
      ? openApplications
      : directoryTab === 'applied'
      ? appliedCompanies
      : roleCatalog;

  const textAndCategoryFiltered = baseRows.filter(({ role }) => {
    const cat = role.profileCategory ?? role.jobDetails?.profileNature ?? 'General';
    if (categoryFilter !== 'ALL' && cat !== categoryFilter) return false;
    const q = companySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      role.company.toLowerCase().includes(q) ||
      role.roleTitle.toLowerCase().includes(q) ||
      cat.toLowerCase().includes(q) ||
      role.location.toLowerCase().includes(q)
    );
  });

  const ctcFiltered = filterByCtcRange(textAndCategoryFiltered, ctcMin, ctcMax);
  const visibleTableRows = sortCompanyItems(ctcFiltered, sortField, sortDirection);

  const handleSortHeader = (nextField: CompanySortField) => {
    if (nextField === sortField) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortField(nextField);
    if (nextField === 'ctc' || nextField === 'yearly_base') {
      setSortDirection('desc');
    } else {
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (field: CompanySortField) => {
    if (sortField !== field) return null;
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-zinc-900" />
    ) : (
      <ArrowDown className="w-3 h-3 text-zinc-900" />
    );
  };

  const ctcSpan = Math.max(1, ctcBoundsMax - ctcBoundsMin);
  const leftPct = ((ctcMin - ctcBoundsMin) / ctcSpan) * 100;
  const rightPct = ((ctcBoundsMax - ctcMax) / ctcSpan) * 100;

  const scopeRoleIds =
    directoryTab === 'open'
      ? new Set(openApplications.map((i) => i.role.id))
      : directoryTab === 'applied'
      ? new Set(appliedCompanies.map((i) => i.role.id))
      : null;

  const filterUpdates = (items: EnrichedUpdate[]) => {
    if (!scopeRoleIds) return items;
    return items.filter((item) => scopeRoleIds.has(item.role.id));
  };

  const handleCta = (update: PlacementUpdate) => {
    if (update.ctaType === 'gform' && update.gformId) {
      onOpenGForm(update.gformId, update.id);
    } else if (update.ctaType === 'test_link') {
      onJumpToInbox();
    } else {
      onToggleComplete(update.id);
    }
  };

  return (
    <div className="space-y-6">
      {student.placedRoleId && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-center gap-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <p className="text-xs text-emerald-900">
            <span className="font-semibold">Placed at {student.placedCompanyName}.</span>{' '}
            Under One Student, One Offer, remaining shortlists and waitlists have been automatically cleared.
          </p>
        </div>
      )}

      {/* Missed Essentials Alert */}
      {missedCompaniesCount > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>{missedCompaniesCount} applied company(s)</strong> have unchecked{' '}
              <strong>Essentials</strong> (GForms, external portal registrations, or test links) — check them off once submitted.
            </span>
          </div>
          {directoryTab !== 'applied' && (
            <button
              type="button"
              onClick={() => setDirectoryTab('applied')}
              className="text-xs font-semibold underline underline-offset-2 text-amber-900"
            >
              Review Applied ({appliedCompanies.length})
            </button>
          )}
        </div>
      )}

      {/* Placement Credits (150 Quota) & Incentive Points Strip */}
      {(() => {
        const creditSummary = computeStudentLedgerSummary(
          student.id,
          roles,
          pipeline,
          creditTransactions
        );
        return (
          <div className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <span className="text-zinc-500">Total Credits : </span>
                <span className="font-semibold text-zinc-900 tabular-nums">
                  {creditSummary.totalCreditsPool}
                </span>
              </div>
              <div>
                <span className="text-zinc-500">Used Credits : </span>
                <span className="font-semibold text-rose-700 tabular-nums">
                  {creditSummary.usedCredits}
                </span>
              </div>
              <div>
                <span className="text-zinc-500">Remaining : </span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  {creditSummary.remainingCredits} Cr.
                </span>
              </div>
              <div>
                <span className="text-zinc-500">Incentive Points : </span>
                <span className="font-semibold text-zinc-900 tabular-nums">
                  {creditSummary.remainingIncentivePoints} pts
                </span>
                <span className="text-[11px] text-zinc-400 ml-1">
                  (10 pts = 1 Cr.)
                </span>
              </div>
            </div>

            {onOpenCreditsLedger && (
              <button
                type="button"
                onClick={onOpenCreditsLedger}
                className="text-xs font-semibold text-zinc-800 hover:text-zinc-950 underline underline-offset-2"
              >
                View Credits &amp; Incentive Ledger (CR/DR) →
              </button>
            )}
          </div>
        );
      })()}

      {/* Segmented View Switcher + Draggable CTC Range Slider + Category & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-lg bg-zinc-100 p-0.5 border border-zinc-200/70 self-start">
          <button
            type="button"
            onClick={() => setDirectoryTab('open')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition ${
              directoryTab === 'open'
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Open Applications ({openApplications.length})
          </button>
          <button
            type="button"
            onClick={() => setDirectoryTab('applied')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition ${
              directoryTab === 'applied'
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Applied ({appliedCompanies.length})
          </button>
          <button
            type="button"
            onClick={() => setDirectoryTab('all')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition ${
              directoryTab === 'all'
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            All Companies ({effectiveRoles.length})
          </button>
        </div>

        {/* Draggable CTC Range Slider + Category + Search */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Dual-Handle Draggable CTC Slider */}
          <div className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-1.5">
            <span className="text-[11px] font-medium text-zinc-500 whitespace-nowrap">
              CTC Range
            </span>
            <div className="relative w-36 h-5 flex items-center">
              <div className="w-full h-1.5 bg-zinc-200 rounded-full relative">
                <div
                  className="absolute h-full bg-zinc-900 rounded-full"
                  style={{
                    left: `${leftPct}%`,
                    right: `${rightPct}%`,
                  }}
                />
              </div>
              <input
                type="range"
                aria-label="Minimum CTC (LPA)"
                min={ctcBoundsMin}
                max={ctcBoundsMax}
                step={0.5}
                value={ctcMin}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setCtcMin(Math.min(val, ctcMax));
                }}
                className="ctc-dual-slider absolute inset-0 w-full h-full"
              />
              <input
                type="range"
                aria-label="Maximum CTC (LPA)"
                min={ctcBoundsMin}
                max={ctcBoundsMax}
                step={0.5}
                value={ctcMax}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setCtcMax(Math.max(val, ctcMin));
                }}
                className="ctc-dual-slider absolute inset-0 w-full h-full"
              />
            </div>
            <span className="text-[11px] font-mono font-medium text-zinc-900 whitespace-nowrap">
              ₹{ctcMin}L – ₹{ctcMax}L
            </span>
          </div>

          <select
            aria-label="Filter by profile category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 focus:outline-none focus:border-zinc-400"
          >
            <option value="ALL">All Categories</option>
            {uniqueCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="relative w-44">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2" />
            <input
              value={companySearch}
              onChange={(e) => setCompanySearch(e.target.value)}
              placeholder="Search companies..."
              className="w-full rounded-lg border border-zinc-200 bg-white pl-8 pr-2.5 py-1.5 text-xs text-zinc-800 focus:outline-none focus:border-zinc-400"
            />
          </div>
        </div>
      </div>

      {/* Company Table (Sorted by Resume Deadline by default, Location below Profile Name) */}
      <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
        {visibleTableRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">
            No companies match the selected tab, CTC range (₹{ctcMin}L–₹{ctcMax}L), or category filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-xs border-collapse">
              <thead className="bg-zinc-50/80 text-[11px] font-semibold text-zinc-600 border-b border-zinc-200">
                <tr>
                  <th className="px-3 py-2.5 whitespace-nowrap">Sl No.</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortHeader('company')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900"
                    >
                      Company Name
                      {renderSortIcon('company')}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Profile Name</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortHeader('ctc')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900"
                    >
                      CTC
                      {renderSortIcon('ctc')}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortHeader('yearly_base')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900"
                    >
                      Yearly Base
                      {renderSortIcon('yearly_base')}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortHeader('credits')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900"
                      title="Application credits required"
                    >
                      Cr.
                      {renderSortIcon('credits')}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortHeader('profile_category')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900"
                    >
                      Profile Category
                      {renderSortIcon('profile_category')}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortHeader('resume_deadline')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900"
                    >
                      Resume Deadline
                      {renderSortIcon('resume_deadline')}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Essentials</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {visibleTableRows.map(
                  ({ role, eligibility, pipelineEntry, isApplied, essentials }, index) => (
                    <tr key={role.id} className="hover:bg-zinc-50/70 transition align-top">
                      <td className="px-3 py-3 text-zinc-500 font-mono whitespace-nowrap">
                        {index + 1}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveModal({
                              kind: 'company',
                              role,
                              isEligible: eligibility.eligible,
                              isApplied,
                            })
                          }
                          className="text-left font-semibold text-zinc-900 hover:underline underline-offset-4 decoration-zinc-400 cursor-pointer transition"
                          title={`View company overview for ${role.company}`}
                        >
                          {role.company}
                        </button>
                      </td>
                      <td className="px-3 py-3 min-w-[190px]">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveModal({
                              kind: 'jaf',
                              role,
                              isEligible: eligibility.eligible,
                              isApplied,
                            })
                          }
                          className="text-left text-zinc-800 font-medium hover:text-zinc-950 hover:underline underline-offset-4 decoration-zinc-400 cursor-pointer transition"
                          title={`View job details & JAF for ${role.roleTitle}`}
                        >
                          {role.roleTitle}
                        </button>
                        <div className="text-[11px] text-zinc-400 inline-flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {role.location}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-semibold text-zinc-900">
                        {role.ctcTotal}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-zinc-700 font-medium">
                        {formatYearlyBase(role.ctcFixed)}
                      </td>
                      <td
                        className="px-3 py-3 whitespace-nowrap text-[11px] font-semibold text-zinc-900 tabular-nums"
                        title={`Uses ${getRoleCreditCost(role)} of your 150 placement credits`}
                      >
                        {getRoleCreditCost(role)}
                      </td>
                      <td
                        className="px-3 py-3 whitespace-nowrap text-zinc-600"
                        title={`Min CGPA: ${role.minCgpa.toFixed(1)}+ · Branches: ${role.eligibleBranches.join(', ')} · Degrees: ${role.eligibleDegrees.join(', ')}`}
                      >
                        <div>{role.profileCategory ?? role.jobDetails?.profileNature ?? 'General'}</div>
                        <div className="text-[11px] text-zinc-400">
                          CGPA {role.minCgpa.toFixed(1)}+
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-zinc-700">
                        {role.resumeDeadline ?? 'TBD'}
                      </td>

                      {/* Company-Specific Essentials Checklist */}
                      <td className="px-3 py-3 min-w-[235px]">
                        <div className="space-y-1.5">
                          {essentials.map((ess) => {
                            const isMissed = isApplied && !ess.done;
                            const inlineForm = ess.gformId
                              ? role.gforms.find((g) => g.id === ess.gformId)
                              : undefined;
                            const wasFormSubmitted = Boolean(
                              ess.gformId && submittedGFormIds.includes(ess.gformId)
                            );

                            return (
                              <div
                                key={ess.id}
                                className="flex items-center justify-between gap-2 text-[11px]"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    aria-label={`Mark ${ess.label} complete manually`}
                                    checked={ess.done}
                                    onChange={() =>
                                      onToggleEssentialCheck?.(role.id, ess.id)
                                    }
                                    className={`h-3.5 w-3.5 rounded cursor-pointer accent-zinc-900 shrink-0 ${
                                      isMissed ? 'ring-1 ring-amber-400' : ''
                                    }`}
                                    title="Check manually after completing this requirement"
                                  />

                                  {inlineForm ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setQuickGForm({ role, form: inlineForm })
                                      }
                                      className={`text-left truncate underline underline-offset-2 decoration-zinc-300 hover:decoration-zinc-900 cursor-pointer transition ${
                                        ess.done
                                          ? 'text-zinc-400 line-through'
                                          : isMissed
                                          ? 'text-amber-800 font-medium hover:text-amber-950'
                                          : 'text-zinc-800 font-medium hover:text-zinc-950'
                                      }`}
                                      title="Open Quick-Fill GForm modal here"
                                    >
                                      {ess.label}
                                    </button>
                                  ) : ess.url ? (
                                    <a
                                      href={ess.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className={`inline-flex items-center gap-1 truncate underline underline-offset-2 decoration-zinc-300 hover:decoration-zinc-900 transition ${
                                        ess.done
                                          ? 'text-zinc-400 line-through'
                                          : isMissed
                                          ? 'text-amber-800 font-medium hover:text-amber-950'
                                          : 'text-zinc-800 font-medium hover:text-zinc-950'
                                      }`}
                                      title={`Open external site: ${ess.url}`}
                                    >
                                      <span className="truncate">{ess.label}</span>
                                      <ExternalLink className="w-2.5 h-2.5 shrink-0 text-zinc-400" />
                                    </a>
                                  ) : (
                                    <span
                                      className={`truncate ${
                                        ess.done
                                          ? 'text-zinc-400 line-through'
                                          : isMissed
                                          ? 'text-amber-800 font-medium'
                                          : 'text-zinc-700'
                                      }`}
                                    >
                                      {ess.label}
                                    </span>
                                  )}
                                </div>

                                <div className="shrink-0 flex items-center gap-1.5">
                                  {inlineForm && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setQuickGForm({ role, form: inlineForm })
                                      }
                                      className={`text-[10px] font-medium px-1.5 py-0.5 rounded border transition ${
                                        wasFormSubmitted
                                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                          : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-800'
                                      }`}
                                    >
                                      {wasFormSubmitted ? 'Filled ✓' : 'Quick Fill'}
                                    </button>
                                  )}
                                  {ess.url && inlineForm && (
                                    <a
                                      href={ess.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      title={`Open external Google Form link: ${ess.url}`}
                                      className="text-zinc-400 hover:text-zinc-900"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </td>

                      {/* Action Column */}
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isApplied && pipelineEntry ? (
                            <span
                              className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${stageTone(
                                pipelineEntry.stage
                              )}`}
                            >
                              {formatStageLabel(pipelineEntry)}
                            </span>
                          ) : eligibility.eligible && onApplyRole ? (
                            (() => {
                              const cost = getRoleCreditCost(role);
                              const rem = computeStudentLedgerSummary(
                                student.id,
                                roles,
                                pipeline,
                                creditTransactions
                              ).remainingCredits;
                              const canAfford = rem >= cost;
                              return (
                                <button
                                  type="button"
                                  disabled={!canAfford}
                                  onClick={() => onApplyRole(role.id)}
                                  title={
                                    canAfford
                                      ? `Apply (${cost} Cr. will be debited from ${rem} remaining)`
                                      : `Need ${cost} Cr. (${rem} remaining)`
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-200 disabled:text-zinc-500 text-white text-[11px] font-medium transition"
                                >
                                  Apply ({cost} Cr.)
                                  <ArrowUpRight className="w-3 h-3" />
                                </button>
                              );
                            })()
                          ) : (
                            <span
                              title={eligibility.reasons.join(' · ')}
                              className="text-[11px] text-zinc-400"
                            >
                              Ineligible
                            </span>
                          )}

                          {onOpenUpdatesForRole && (
                            <button
                              type="button"
                              onClick={() => onOpenUpdatesForRole(role.id)}
                              className="px-2 py-1 rounded-md border border-zinc-200 text-[11px] font-medium text-zinc-600 hover:text-zinc-900 hover:bg-white transition"
                            >
                              Updates
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setActiveModal({
                                kind: 'jaf',
                                role,
                                isEligible: eligibility.eligible,
                                isApplied,
                              })
                            }
                            className="px-2 py-1 rounded-md border border-zinc-200 text-[11px] font-medium text-zinc-600 hover:text-zinc-900 hover:bg-white transition"
                          >
                            JAF
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {activeModal?.kind === 'company' && (
        <CompanyBriefModal
          role={activeModal.role}
          isEligible={activeModal.isEligible}
          isApplied={activeModal.isApplied}
          onClose={() => setActiveModal(null)}
          onSwitchToJaf={() =>
            setActiveModal((cur) => (cur ? { ...cur, kind: 'jaf' } : null))
          }
          onApply={
            onApplyRole
              ? () => {
                  onApplyRole(activeModal.role.id);
                  setActiveModal((cur) => (cur ? { ...cur, isApplied: true } : null));
                }
              : undefined
          }
        />
      )}

      {activeModal?.kind === 'jaf' && (
        <ProfileJafModal
          role={activeModal.role}
          isEligible={activeModal.isEligible}
          isApplied={activeModal.isApplied}
          onClose={() => setActiveModal(null)}
          onSwitchToCompany={() =>
            setActiveModal((cur) => (cur ? { ...cur, kind: 'company' } : null))
          }
          onApply={
            onApplyRole
              ? () => {
                  onApplyRole(activeModal.role.id);
                  setActiveModal((cur) => (cur ? { ...cur, isApplied: true } : null));
                }
              : undefined
          }
        />
      )}

      {quickGForm && (
        <QuickFillGFormModal
          role={quickGForm.role}
          form={quickGForm.form}
          student={student}
          onClose={() => setQuickGForm(null)}
          onSubmitForm={(formId) => {
            setSubmittedGFormIds((prev) =>
              prev.includes(formId) ? prev : [...prev, formId]
            );
          }}
        />
      )}

      {/* Action Timeline & Updates for Open / Applied */}
      {directoryTab !== 'all' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-1">
          <section className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Needs Action · {filterUpdates(feed.actionRequired).length}
              </h2>
              <span className="text-[11px] text-zinc-400">Sorted by deadline</span>
            </div>

            {filterUpdates(feed.actionRequired).length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500">
                No pending action items in this section.
              </div>
            ) : (
              <div className="space-y-3">
                {filterUpdates(feed.actionRequired).map(
                  ({ update, role, isCompleted, isUrgent }) => (
                    <div
                      key={update.id}
                      className={`rounded-xl border bg-white p-4 transition ${
                        isCompleted
                          ? 'border-zinc-200/70 opacity-60'
                          : 'border-zinc-200 hover:border-zinc-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                isCompleted
                                  ? 'bg-emerald-500'
                                  : isUrgent
                                  ? 'bg-rose-500'
                                  : 'bg-zinc-400'
                              }`}
                            />
                            <span className="font-semibold text-zinc-900">{role.company}</span>
                            <span className="text-zinc-400">·</span>
                            <span className="text-zinc-500 truncate">{role.roleTitle}</span>
                            {update.deadlineLabel && (
                              <span
                                className={`text-[11px] font-medium ${
                                  isUrgent && !isCompleted ? 'text-rose-600' : 'text-zinc-500'
                                }`}
                              >
                                · {update.deadlineLabel}
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-medium text-zinc-900 leading-snug">
                            {update.title}
                          </h3>
                        </div>

                        <button
                          onClick={() => onToggleComplete(update.id)}
                          title={isCompleted ? 'Completed' : 'Mark done'}
                          className={`shrink-0 w-7 h-7 rounded-lg border flex items-center justify-center transition ${
                            isCompleted
                              ? 'bg-zinc-900 border-zinc-900 text-white'
                              : 'border-zinc-200 text-zinc-400 hover:text-zinc-900 hover:border-zinc-300'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <p className="mt-1.5 text-xs text-zinc-500 leading-relaxed">{update.body}</p>

                      <div className="mt-3 pt-3 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                          <span>
                            {update.channels.map((ch) => CHANNEL_LABEL[ch]).join(' · ')}
                          </span>
                          {update.rawWhatsAppNoiseCount && (
                            <span>({update.rawWhatsAppNoiseCount} merged)</span>
                          )}
                        </div>

                        {update.ctaType !== 'none' && !isCompleted && (
                          <button
                            onClick={() => handleCta(update)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium transition"
                          >
                            {update.ctaLabel ?? 'Take Action'}
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Announcements · {filterUpdates(feed.passiveInfo).length}
              </h2>
              <span className="text-[11px] text-zinc-400">No deadline</span>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white divide-y divide-zinc-100">
              {filterUpdates(feed.passiveInfo).length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500">
                  No passive announcements in this section.
                </div>
              ) : (
                filterUpdates(feed.passiveInfo).map(({ update, role }) => (
                  <div key={update.id} className="p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-medium text-zinc-900">{role.company}</span>
                      <span className="text-zinc-400">{update.receivedAtLabel}</span>
                    </div>
                    <h3 className="text-xs font-medium text-zinc-800">{update.title}</h3>
                    <p className="text-xs text-zinc-500 leading-relaxed">{update.body}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

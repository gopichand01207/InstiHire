import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  Coins,
  PlusCircle,
  Sparkles,
} from 'lucide-react';
import {
  computeStudentLedgerSummary,
  getRolePptIncentive,
  INCENTIVE_POINTS_PER_CREDIT,
} from '../engine/credits';
import {
  CompanyRole,
  CreditTransaction,
  LedgerBucket,
  PipelineEntry,
  StudentProfile,
} from '../types/placement';

interface CreditsWorkspaceProps {
  student: StudentProfile;
  roles: CompanyRole[];
  pipeline: PipelineEntry[];
  creditTransactions?: CreditTransaction[];
  attendedPptKeys?: Record<string, boolean>;
  onAttendPpt?: (roleId: string) => void;
  onConvertIncentives?: (creditsToMint: number) => void;
}

export const CreditsWorkspace: React.FC<CreditsWorkspaceProps> = ({
  student,
  roles,
  pipeline,
  creditTransactions = [],
  attendedPptKeys = {},
  onAttendPpt,
  onConvertIncentives,
}) => {
  const [ledgerFilter, setLedgerFilter] = useState<'all' | LedgerBucket>('all');
  const [creditsToConvertInput, setCreditsToConvertInput] = useState<number>(1);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  const summary = useMemo(
    () =>
      computeStudentLedgerSummary(
        student.id,
        roles,
        pipeline,
        creditTransactions
      ),
    [student.id, roles, pipeline, creditTransactions]
  );

  const visibleRows = useMemo(() => {
    if (ledgerFilter === 'credits') return summary.creditRows;
    if (ledgerFilter === 'incentive') return summary.incentiveRows;
    return summary.allRows;
  }, [ledgerFilter, summary]);

  const pptRoles = useMemo(
    () =>
      roles.filter(
        (r) =>
          (r.pptSchedule &&
            r.pptSchedule !== '-' &&
            r.pptSchedule.toLowerCase() !== 'no') ||
          Boolean(r.pptIncentivePoints)
      ),
    [roles]
  );

  const handleConvert = () => {
    if (!onConvertIncentives) return;
    const clamped = Math.min(
      Math.max(1, creditsToConvertInput),
      summary.convertibleCreditsAvailable
    );
    if (clamped <= 0) return;
    onConvertIncentives(clamped);
    setFeedbackToast(
      `Converted ${clamped * INCENTIVE_POINTS_PER_CREDIT} incentive pts into +${clamped} Placement Credit(s).`
    );
    setTimeout(() => setFeedbackToast(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-zinc-900">
            Credits &amp; Incentive Points Ledger
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Every student receives 150 Placement Credits. Applying debits company credits (DR); attending PPTs earns Incentive Points convertible at 10 pts = 1 Credit (CR).
          </p>
        </div>
        <div className="text-xs font-mono text-zinc-500 shrink-0">
          {student.name} · {student.rollNumber}
        </div>
      </div>

      {feedbackToast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackToast}</span>
        </div>
      )}

      {/* KPI Balance Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <div className="text-[11px] font-medium text-zinc-500">
            Remaining Placement Credits
          </div>
          <div className="text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
            {summary.remainingCredits}{' '}
            <span className="text-xs font-normal text-zinc-400">
              / {summary.totalCreditsPool} Cr.
            </span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">
            Base {summary.baseCredits} Cr.
            {summary.convertedCreditsAdded > 0
              ? ` + ${summary.convertedCreditsAdded} converted`
              : ''}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <div className="text-[11px] font-medium text-zinc-500">
            Used Credits (Applications)
          </div>
          <div className="text-2xl font-semibold text-rose-700 mt-1 tabular-nums">
            {summary.usedCredits}{' '}
            <span className="text-xs font-normal text-zinc-400">Cr. DR</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">
            Strictly debited on application
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <div className="text-[11px] font-medium text-zinc-500">
            Available Incentive Points
          </div>
          <div className="text-2xl font-semibold text-emerald-700 mt-1 tabular-nums">
            {summary.remainingIncentivePoints}{' '}
            <span className="text-xs font-normal text-zinc-400">pts</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">
            Worth +{summary.convertibleCreditsAvailable} Cr. (10 pts = 1 Cr.)
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 flex flex-col justify-between gap-2">
          <div className="text-[11px] font-medium text-zinc-500 flex items-center gap-1">
            <ArrowRightLeft className="w-3.5 h-3.5 text-zinc-400" />
            Convert Incentive Points
          </div>

          {summary.convertibleCreditsAvailable > 0 && onConvertIncentives ? (
            <div className="flex items-center gap-2">
              <select
                aria-label="Credits to convert from incentive points"
                value={Math.min(creditsToConvertInput, summary.convertibleCreditsAvailable)}
                onChange={(e) => setCreditsToConvertInput(Number(e.target.value))}
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-xs font-medium text-zinc-900"
              >
                {Array.from(
                  { length: summary.convertibleCreditsAvailable },
                  (_, i) => i + 1
                ).map((cr) => (
                  <option key={cr} value={cr}>
                    {cr * INCENTIVE_POINTS_PER_CREDIT} pts → +{cr} Cr.
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleConvert}
                className="flex-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-2.5 py-1.5 transition whitespace-nowrap"
              >
                Convert
              </button>
            </div>
          ) : (
            <div className="text-[11px] text-zinc-400">
              Attend PPTs below to collect 10+ incentive points.
            </div>
          )}
        </div>
      </div>

      {/* PPT Attendance -> Earn Incentive Points */}
      <section className="rounded-xl border border-zinc-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Company PPT Attendance · Earn Incentive Points (CR)
              </h2>
              <p className="text-xs text-zinc-500">
                Attending Pre-Placement Talks earns Incentive Points that convert at 10 pts = 1 Placement Credit.
              </p>
            </div>
          </div>
          <span className="text-[11px] font-medium text-zinc-500">
            10 Incentive Pts = 1 Credit
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {pptRoles.map((role) => {
            const key = `${student.id}:${role.id}`;
            const attended = Boolean(attendedPptKeys[key]);
            const pts = getRolePptIncentive(role);

            return (
              <div
                key={role.id}
                className="rounded-lg border border-zinc-200 bg-zinc-50/40 p-3 text-xs flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-zinc-900 truncate">
                    {role.company}
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate">
                    PPT: {role.pptSchedule ?? 'Scheduled'} · +{pts} pts
                  </div>
                </div>

                {attended ? (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3 h-3" />
                    +{pts} pts CR
                  </span>
                ) : onAttendPpt ? (
                  <button
                    type="button"
                    onClick={() => {
                      onAttendPpt(role.id);
                      setFeedbackToast(
                        `Credited +${pts} Incentive Points (CR) for ${role.company} PPT.`
                      );
                      setTimeout(() => setFeedbackToast(null), 3500);
                    }}
                    className="shrink-0 inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-100 px-2.5 py-1 text-[11px] font-medium text-zinc-800 transition"
                  >
                    <PlusCircle className="w-3 h-3" />
                    Attend (+{pts} pts)
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* Transaction History Ledger (CR / DR with Company Name) */}
      <section className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/60">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-zinc-600" />
            <h2 className="text-sm font-semibold text-zinc-900">
              Credits &amp; Incentive Points Transactions ({visibleRows.length})
            </h2>
          </div>

          <div className="inline-flex rounded-lg bg-zinc-100 p-0.5 border border-zinc-200/70">
            {(
              [
                { id: 'all', label: `All (${summary.allRows.length})` },
                { id: 'credits', label: `Credits (${summary.creditRows.length})` },
                {
                  id: 'incentive',
                  label: `Incentive Pts (${summary.incentiveRows.length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLedgerFilter(tab.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                  ledgerFilter === tab.id
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-medium text-zinc-500">
              <tr>
                <th className="px-4 py-2.5 whitespace-nowrap">Date / Time</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Ledger</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Company Name</th>
                <th className="px-4 py-2.5 whitespace-nowrap">CR / DR</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Amount</th>
                <th className="px-4 py-2.5">Particulars</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">
                  Balance After
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {visibleRows.map((row) => {
                const isCredit = row.direction === 'CR';
                const unit = row.ledger === 'credits' ? 'Cr.' : 'pts';
                return (
                  <tr key={row.id} className="hover:bg-zinc-50/70 transition">
                    <td className="px-4 py-3 text-zinc-500 whitespace-nowrap font-mono text-[11px]">
                      {row.timestampLabel}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-700">
                        {row.ledger === 'credits' ? 'Placement Credits' : 'Incentive Pts'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-zinc-900 whitespace-nowrap">
                      {row.companyName}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${
                          isCredit
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {row.direction}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 font-semibold whitespace-nowrap tabular-nums ${
                        isCredit ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {row.amount} {unit}
                    </td>
                    <td className="px-4 py-3 text-zinc-600">{row.description}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-zinc-900 whitespace-nowrap">
                      {row.balanceAfter} {unit}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

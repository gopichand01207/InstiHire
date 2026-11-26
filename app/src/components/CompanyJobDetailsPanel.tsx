import React from 'react';
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  IndianRupee,
  MessageCircle,
  Stethoscope,
} from 'lucide-react';
import { CompanyRole } from '../types/placement';

interface CompanyJobDetailsPanelProps {
  role: CompanyRole;
}

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export const CompanyJobDetailsPanel: React.FC<CompanyJobDetailsPanelProps> = ({ role }) => {
  const details = role.jobDetails;
  if (!details) return null;

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-zinc-500" />
            {role.company} · Job Details &amp; Compensation
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Bond terms, selection format, external links, and program-wise salary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {details.externalFormUrl && (
            <a
              href={details.externalFormUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-3 py-1.5 transition"
            >
              External Form
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          {details.whatsAppGroupUrl && (
            <a
              href={details.whatsAppGroupUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-medium px-3 py-1.5 transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp Group
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* Bond Warning Banner if Applicable */}
      {details.bondRequired && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Service Bond / Contract Required: </span>
            <span>{details.bondDetails ?? 'Contract terms apply.'}</span>
          </div>
        </div>
      )}

      {/* Key JAF Metadata Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="text-[11px] text-slate-500">Offer Type</div>
          <div className="font-semibold text-slate-900 mt-0.5">
            {details.offerType ?? 'Domestic'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="text-[11px] text-slate-500">Profile Nature</div>
          <div className="font-semibold text-slate-900 mt-0.5">
            {details.profileNature ?? 'General'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="text-[11px] text-slate-500">Interview Mode</div>
          <div className="font-semibold text-slate-900 mt-0.5">
            {details.interviewMode ?? 'TBD'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="text-[11px] text-slate-500">Group Discussion</div>
          <div className="font-semibold text-slate-900 mt-0.5">
            {details.groupDiscussion ? 'Yes' : 'No'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="text-[11px] text-slate-500 flex items-center gap-1">
            <Stethoscope className="w-3 h-3" /> Medical Test
          </div>
          <div className="font-semibold text-slate-900 mt-0.5">
            {details.medicalTestRequired ? 'Yes' : 'No'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="text-[11px] text-slate-500">Test Requirement</div>
          <div className="font-semibold text-slate-900 mt-0.5">
            {details.testRequirements ?? `CGPA ≥ ${role.minCgpa}`}
          </div>
        </div>
      </div>

      {/* Eligible Programs */}
      {details.eligibleProgramsDetail && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {details.eligibleProgramsDetail.undergraduate && (
            <div className="rounded-lg border border-slate-200 p-3 space-y-1">
              <div className="font-bold text-slate-800">Undergraduate</div>
              <ul className="text-slate-600 space-y-0.5 list-disc list-inside">
                {details.eligibleProgramsDetail.undergraduate.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          )}
          {details.eligibleProgramsDetail.postgraduate && (
            <div className="rounded-lg border border-slate-200 p-3 space-y-1">
              <div className="font-bold text-slate-800">Postgraduate</div>
              <ul className="text-slate-600 space-y-0.5 list-disc list-inside">
                {details.eligibleProgramsDetail.postgraduate.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          )}
          {details.eligibleProgramsDetail.doctorate && (
            <div className="rounded-lg border border-slate-200 p-3 space-y-1">
              <div className="font-bold text-slate-800">Doctorate</div>
              <ul className="text-slate-600 space-y-0.5 list-disc list-inside">
                {details.eligibleProgramsDetail.doctorate.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Program-wise Salary Table */}
      {details.salaryBreakdown && details.salaryBreakdown.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
            Program-wise Salary Breakdown (INR)
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 font-semibold">Program</th>
                  <th className="px-3 py-2 font-semibold">CTC (Annual)</th>
                  <th className="px-3 py-2 font-semibold">Gross Taxable</th>
                  <th className="px-3 py-2 font-semibold">Fixed Basic / Mo</th>
                  <th className="px-3 py-2 font-semibold">Joining Bonus</th>
                  <th className="px-3 py-2 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {details.salaryBreakdown.map((row) => (
                  <tr key={row.program} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                      {row.program}
                    </td>
                    <td className="px-3 py-2 font-semibold text-emerald-700 whitespace-nowrap">
                      {formatInr(row.ctcAnnual)}
                    </td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                      {formatInr(row.grossTaxableAnnual)}
                    </td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                      {formatInr(row.fixedMonthlyPay)}
                    </td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                      {row.joiningBonus ? formatInr(row.joiningBonus) : '—'}
                    </td>
                    <td className="px-3 py-2 text-[11px] text-slate-500 min-w-[220px]">
                      {row.notes ?? 'Same structure as B.Tech'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

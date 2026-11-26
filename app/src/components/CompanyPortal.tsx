import React, { useState } from 'react';
import {
  Award,
  BellPlus,
  Building2,
  CheckCircle2,
  ClipboardList,
  MapPin,
  RotateCcw,
  UserPlus,
  Users,
} from 'lucide-react';
import { evaluateEligibility } from '../engine/eligibility';
import { CompanyChannelPanel } from './CompanyChannelPanel';
import { CompanyJobDetailsPanel } from './CompanyJobDetailsPanel';
import {
  CompanyRole,
  PipelineEntry,
  PlacementState,
  PlacementUpdate,
  StudentProfile,
} from '../types/placement';

interface CompanyPortalProps {
  state: PlacementState;
  roleId: string;
  recruiterEmail: string;
  onMarkPlaced: (studentId: string, winningRoleId: string) => void;
  onUndoCascade: () => void;
  onShortlistStudent: (studentId: string, roleId: string) => void;
  onBroadcastUpdate: (update: PlacementUpdate) => void;
  onSendMessage?: (roleId: string, text: string, group?: import('../types/placement').DiscussionGroup) => void;
}

const STAGE_BADGE: Record<PipelineEntry['stage'], string> = {
  placed: 'bg-emerald-600 text-white',
  shortlisted: 'bg-indigo-100 text-indigo-800',
  gd_scheduled: 'bg-sky-100 text-sky-800',
  waitlisted: 'bg-amber-100 text-amber-900',
  applied: 'bg-zinc-100 text-zinc-700',
  removed_one_offer: 'bg-slate-100 text-slate-400 line-through',
};

export const CompanyPortal: React.FC<CompanyPortalProps> = ({
  state,
  roleId,
  recruiterEmail,
  onMarkPlaced,
  onUndoCascade,
  onShortlistStudent,
  onBroadcastUpdate,
  onSendMessage,
}) => {
  const role: CompanyRole = state.roles.find((r) => r.id === roleId) ?? state.roles[0];

  const [updateKind, setUpdateKind] = useState<'action' | 'info'>('action');
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateBody, setUpdateBody] = useState('');
  const [updateDeadline, setUpdateDeadline] = useState('Tomorrow, 5:00 PM');
  const [postedToast, setPostedToast] = useState(false);

  const studentMap = new Map<string, StudentProfile>(
    state.students.map((s) => [s.id, s])
  );

  const rolePipeline = state.pipeline.filter((p) => p.roleId === role.id);
  const activePipeline = rolePipeline.filter((p) => p.stage !== 'removed_one_offer');
  const removedPipeline = rolePipeline.filter((p) => p.stage === 'removed_one_offer');

  const pipelineStudentIds = new Set(rolePipeline.map((p) => p.studentId));
  const eligibleUnassigned = state.students.filter(
    (s) => !pipelineStudentIds.has(s.id) && evaluateEligibility(s, role).eligible
  );

  const roleUpdates = state.updates.filter((u) => u.roleId === role.id);
  const latestAuditForRole =
    state.auditLog[0]?.winningRoleId === role.id ? state.auditLog[0] : null;

  const handlePostAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateTitle.trim()) return;

    const nextUpdate: PlacementUpdate = {
      id: `upd-co-${Date.now()}`,
      roleId: role.id,
      company: role.company,
      roleTitle: role.roleTitle,
      kind: updateKind,
      title: updateTitle.trim(),
      body:
        updateBody.trim() ||
        `Posted by ${role.company} Recruiting Team (${recruiterEmail}).`,
      deadlineIso: updateKind === 'action' ? '2026-11-27T17:00:00+05:30' : undefined,
      deadlineLabel: updateKind === 'action' ? updateDeadline : undefined,
      channels: ['portal', 'smail'],
      receivedAtIso: new Date().toISOString(),
      receivedAtLabel: 'Just now',
      ctaType: updateKind === 'action' ? 'portal' : 'none',
      ctaLabel: updateKind === 'action' ? 'Complete Requirement' : undefined,
      rawWhatsAppNoiseCount: 1,
      completedByStudentIds: [],
    };

    onBroadcastUpdate(nextUpdate);
    setUpdateTitle('');
    setUpdateBody('');
    setPostedToast(true);
    setTimeout(() => setPostedToast(false), 2400);
  };

  return (
    <div className="space-y-6">
      {/* Company Header Card */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-900">
              <Building2 className="w-3.5 h-3.5 text-zinc-500" />
              {role.company}
            </span>
            <span className="text-zinc-300">·</span>
            <span className="font-medium text-emerald-700">
              {role.ctcTotal}
            </span>
            <span className="text-zinc-300">·</span>
            <span className="inline-flex items-center gap-1 text-zinc-500">
              <MapPin className="w-3.5 h-3.5" />
              {role.location}
            </span>
          </div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-900">{role.roleTitle}</h2>
          <p className="text-xs text-zinc-500">{role.jdSummary}</p>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-zinc-500">
            <span>Branches: {role.eligibleBranches.join(', ')}</span>
            <span>· Degrees: {role.eligibleDegrees.join(', ')}</span>
            <span>· Min CGPA: {role.minCgpa.toFixed(2)}</span>
          </div>
        </div>

        <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
          <span className="text-[11px] font-mono text-zinc-400">
            {recruiterEmail}
          </span>
          {state.auditLog.length > 0 && (
            <button
              type="button"
              onClick={onUndoCascade}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Undo ({state.auditLog[0].placedStudentName})
            </button>
          )}
        </div>
      </div>

      {/* Latest Offer Cascade Banner */}
      {latestAuditForRole && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            Offer extended to {latestAuditForRole.placedStudentName}! SyncPlacement scrubbed{' '}
            {latestAuditForRole.removedFrom.length} overlapping application(s) and promoted{' '}
            {latestAuditForRole.promoted.length} waitlisted candidate(s) campus-wide.
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Candidate Pipeline & Offer Desk */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                Active Candidate Pipeline ({activePipeline.length})
              </h3>
              <p className="text-xs text-slate-500">
                Extend an offer to automatically enforce IITM’s One-Student-One-Offer rule.
              </p>
            </div>
          </div>

          {activePipeline.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
              No candidates shortlisted yet for {role.company}. Shortlist eligible applicants below.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activePipeline.map((entry) => {
                const s = studentMap.get(entry.studentId);
                if (!s) return null;
                const canExtendOffer =
                  (entry.stage === 'shortlisted' || entry.stage === 'gd_scheduled') &&
                  s.placedRoleId === null;

                return (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{s.name}</span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {s.rollNumber} · {s.branch} · {s.cgpa.toFixed(2)}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            STAGE_BADGE[entry.stage]
                          }`}
                        >
                          {entry.stage === 'waitlisted'
                            ? `WAITLIST #${entry.waitlistRank}`
                            : entry.stage.replace('_', ' ').toUpperCase()}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {s.internships}
                      </div>
                      {(entry.slotLabel || entry.note) && (
                        <div className="text-[11px] text-indigo-700 font-medium">
                          {entry.slotLabel ?? ''}
                          {entry.slotLabel && entry.note ? ' · ' : ''}
                          {entry.note ?? ''}
                        </div>
                      )}
                    </div>

                    {entry.stage === 'applied' && (
                      <button
                        type="button"
                        onClick={() => onShortlistStudent(s.id, role.id)}
                        className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-3 py-1.5 transition"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Shortlist
                      </button>
                    )}

                    {canExtendOffer && (
                      <button
                        type="button"
                        onClick={() => onMarkPlaced(s.id, role.id)}
                        className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 transition"
                      >
                        <Award className="w-3.5 h-3.5" />
                        Extend Offer
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Auto-Scrubbed One-Offer History */}
          {removedPipeline.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Scrubbed by One-Student-One-Offer ({removedPipeline.length})
              </div>
              {removedPipeline.map((entry) => {
                const s = studentMap.get(entry.studentId);
                if (!s) return null;
                return (
                  <div
                    key={entry.id}
                    className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 flex items-center justify-between text-[11px] text-slate-400"
                  >
                    <span className="line-through">
                      {s.name} ({s.rollNumber})
                    </span>
                    <span>{entry.note}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Eligible Unassigned Pool */}
          {eligibleUnassigned.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="text-xs font-bold text-slate-800">
                Other Eligible Unplaced Students ({eligibleUnassigned.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {eligibleUnassigned.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-lg border border-slate-200 p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{s.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {s.rollNumber} · {s.branch} · {s.cgpa.toFixed(2)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onShortlistStudent(s.id, role.id)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold px-2.5 py-1 text-[11px]"
                    >
                      <UserPlus className="w-3 h-3" />
                      Shortlist
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right 5 Cols: Post Company Update + Forms */}
        <section className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handlePostAnnouncement}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BellPlus className="w-4 h-4 text-indigo-600" />
                Post Update to Eligible Students
              </h3>
              {postedToast && (
                <span className="text-xs font-semibold text-emerald-700">Published!</span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Automatically delivered only to students meeting {role.company}’s eligibility cutoff.
            </p>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <select
                value={updateKind}
                onChange={(e) => setUpdateKind(e.target.value as 'action' | 'info')}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5"
              >
                <option value="action">Action Required (Deadline)</option>
                <option value="info">Announcement / Venue FYI</option>
              </select>
              {updateKind === 'action' && (
                <input
                  value={updateDeadline}
                  onChange={(e) => setUpdateDeadline(e.target.value)}
                  placeholder="Deadline label"
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              )}
            </div>

            <input
              required
              value={updateTitle}
              onChange={(e) => setUpdateTitle(e.target.value)}
              placeholder={`e.g., ${role.company} Case Round Room Allocation`}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={updateBody}
              onChange={(e) => setUpdateBody(e.target.value)}
              placeholder="Instructions for shortlisted/eligible students..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2 transition"
            >
              Publish to Student Timelines
            </button>
          </form>

          {/* Attached Forms & Published Updates */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-emerald-600" />
              Role Forms &amp; Active Notices ({role.gforms.length} Forms · {roleUpdates.length} Updates)
            </h3>

            {role.gforms.length > 0 && (
              <div className="space-y-2">
                {role.gforms.map((form) => (
                  <div
                    key={form.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-0.5"
                  >
                    <div className="font-semibold text-slate-800">{form.formTitle}</div>
                    <div className="text-[11px] text-slate-500">
                      Due: {form.dueLabel} · {form.questions.length} questions
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 pt-1">
              {roleUpdates.map((u) => (
                <div key={u.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">{u.title}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                      {u.completedByStudentIds.length} completed
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{u.receivedAtLabel}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Company Discussion & Official Updates Side Tab */}
      <CompanyChannelPanel
        role={role}
        viewer={{
          id: recruiterEmail,
          name: `${role.company} Recruiter`,
          role: 'company',
        }}
        messages={state.chatMessages ?? []}
        updates={state.updates}
        onSendMessage={(targetRoleId, text, group) => onSendMessage?.(targetRoleId, text, group)}
      />

      {/* Rich JAF / Bond / Salary Breakdown when available */}
      <CompanyJobDetailsPanel role={role} />
    </div>
  );
};

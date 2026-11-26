import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BellRing,
  CheckCircle2,
  History,
  MessageSquare,
  PlusCircle,
  RotateCcw,
  Send,
  Users,
  XCircle,
} from 'lucide-react';
import { buildCohortNotificationRunbook } from '../engine/notifications';
import {
  CompanyRole,
  NotificationDispatchLog,
  PipelineEntry,
  PlacementState,
  PlacementUpdate,
  StudentProfile,
} from '../types/placement';
import { ChannelViewerIdentity, CompanyChannelPanel } from './CompanyChannelPanel';

interface PocResolutionTrackerProps {
  state: PlacementState;
  viewer?: ChannelViewerIdentity;
  onMarkPlaced: (studentId: string, winningRoleId: string) => void;
  onUndoCascade: () => void;
  onBroadcastUpdate: (update: PlacementUpdate) => void;
  onSendMessage?: (roleId: string, text: string, group?: import('../types/placement').DiscussionGroup) => void;
  onDispatchNotifications?: (logs: NotificationDispatchLog[]) => void;
}

const STAGE_STYLES: Record<PipelineEntry['stage'], string> = {
  placed: 'bg-emerald-600 text-white',
  shortlisted: 'bg-indigo-100 text-indigo-800',
  gd_scheduled: 'bg-sky-100 text-sky-800',
  waitlisted: 'bg-amber-100 text-amber-900',
  applied: 'bg-zinc-100 text-zinc-700',
  removed_one_offer: 'bg-slate-100 text-slate-400 line-through',
};

export const PocResolutionTracker: React.FC<PocResolutionTrackerProps> = ({
  state,
  viewer = { id: 'poc', name: 'Placement PoC', role: 'poc' },
  onMarkPlaced,
  onUndoCascade,
  onBroadcastUpdate,
  onSendMessage,
  onDispatchNotifications,
}) => {
  const [composerRoleId, setComposerRoleId] = useState<string>(state.roles[0]?.id ?? '');
  const [composerKind, setComposerKind] = useState<'action' | 'info'>('action');
  const [composerTargetGroup, setComposerTargetGroup] =
    useState<import('../types/placement').DiscussionGroup>('general');
  const [composerTitle, setComposerTitle] = useState('');
  const [composerBody, setComposerBody] = useState('');
  const [composerDeadline, setComposerDeadline] = useState('Today, 10:00 PM');
  const [broadcastSuccess, setBroadcastSuccess] = useState(false);
  const [activeChannelRole, setActiveChannelRole] = useState<CompanyRole | null>(null);
  const [runbookDate, setRunbookDate] = useState<string>('2026-11-26');
  const [cohortToast, setCohortToast] = useState<string | null>(null);

  const cohortRunbook = useMemo(
    () =>
      buildCohortNotificationRunbook(
        state.students,
        state.roles,
        state.pipeline,
        runbookDate
      ),
    [state.students, state.roles, state.pipeline, runbookDate]
  );

  const studentMap = new Map<string, StudentProfile>(
    state.students.map((s) => [s.id, s])
  );
  const roleMap = new Map<string, CompanyRole>(state.roles.map((r) => [r.id, r]));

  const latestEvent = state.auditLog[0];

  const handlePublishBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    const role = roleMap.get(composerRoleId);
    if (!role || !composerTitle.trim()) return;

    const newUpdate: PlacementUpdate = {
      id: `upd-poc-${Date.now()}`,
      roleId: role.id,
      company: role.company,
      roleTitle: role.roleTitle,
      kind: composerKind,
      targetGroup: composerTargetGroup,
      title: composerTitle.trim(),
      body:
        composerBody.trim() ||
        'Published directly from PoC Ops Center with automatic branch & CGPA targeting.',
      deadlineIso:
        composerKind === 'action' ? '2026-11-26T22:00:00+05:30' : undefined,
      deadlineLabel: composerKind === 'action' ? composerDeadline : undefined,
      channels: ['portal', 'whatsapp', 'smail'],
      receivedAtIso: new Date().toISOString(),
      receivedAtLabel: 'Just now',
      ctaType: composerKind === 'action' ? 'portal' : 'none',
      ctaLabel: composerKind === 'action' ? 'Complete Now' : undefined,
      rawWhatsAppNoiseCount: 1,
      completedByStudentIds: [],
    };

    onBroadcastUpdate(newUpdate);
    setComposerTitle('');
    setComposerBody('');
    setBroadcastSuccess(true);
    setTimeout(() => setBroadcastSuccess(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-zinc-500" />
            One Student, One Offer — Live Resolution Tracker
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Click <strong>Mark Placed</strong> on any shortlisted or GD student to scrub overlapping pipelines and auto-promote Waitlist #1.
          </p>
        </div>
        {state.auditLog.length > 0 && (
          <button
            onClick={onUndoCascade}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Undo ({latestEvent.placedStudentName})
          </button>
        )}
      </div>

      {/* Latest Cascade Diff Banner */}
      {latestEvent && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Cascade Executed: {latestEvent.placedStudentName} marked PLACED at{' '}
              {latestEvent.winningCompany} ({latestEvent.winningRoleTitle})
            </div>
            <span className="text-[11px] text-emerald-700 font-medium">
              {latestEvent.removedFrom.length} scrubbed · {latestEvent.promoted.length} promoted
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-white border border-emerald-200 p-3 space-y-1">
              <div className="font-semibold text-rose-700 flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" /> Scrubbed from Other Pipelines
              </div>
              {latestEvent.removedFrom.length === 0 ? (
                <p className="text-slate-500">No overlapping shortlists or waitlists.</p>
              ) : (
                latestEvent.removedFrom.map((r, i) => (
                  <div key={i} className="text-slate-700">
                    • <strong>{r.company}</strong> ({r.previousStage.replace('_', ' ')})
                  </div>
                ))
              )}
            </div>

            <div className="rounded-lg bg-white border border-emerald-200 p-3 space-y-1">
              <div className="font-semibold text-emerald-700 flex items-center gap-1">
                <ArrowRight className="w-3.5 h-3.5" /> Auto-Promoted from Waitlist
              </div>
              {latestEvent.promoted.length === 0 ? (
                <p className="text-slate-500">No unplaced waitlist candidates available to promote.</p>
              ) : (
                latestEvent.promoted.map((p, i) => (
                  <div key={i} className="text-slate-700">
                    • <strong>{p.studentName}</strong> (Waitlist #{p.fromRank}) →{' '}
                    <span className="font-semibold text-indigo-700">
                      {p.company} {p.toStage.replace('_', ' ')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Company Pipeline Boards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {state.roles.map((role) => {
          const entries = state.pipeline.filter((p) => p.roleId === role.id);
          if (entries.length === 0) return null;

          const activeEntries = entries.filter((e) => e.stage !== 'removed_one_offer');
          const removedEntries = entries.filter((e) => e.stage === 'removed_one_offer');

          return (
            <div
              key={role.id}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{role.company}</h3>
                  <p className="text-xs text-slate-500">
                    {role.roleTitle} · Min {role.minCgpa.toFixed(1)} CGPA ·{' '}
                    {role.eligibleBranches.join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveChannelRole((cur) => (cur?.id === role.id ? null : role))
                    }
                    className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-lg border transition ${
                      activeChannelRole?.id === role.id
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-200'
                    }`}
                  >
                    <MessageSquare className="w-3 h-3" />
                    Chat &amp; Pin Updates
                  </button>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {activeEntries.length} active
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {activeEntries.map((entry) => {
                  const s = studentMap.get(entry.studentId);
                  if (!s) return null;
                  const canMarkPlaced =
                    (entry.stage === 'shortlisted' || entry.stage === 'gd_scheduled') &&
                    s.placedRoleId === null;

                  return (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-slate-200 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{s.name}</span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {s.rollNumber} ({s.branch} · {s.cgpa})
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              STAGE_STYLES[entry.stage]
                            }`}
                          >
                            {entry.stage === 'waitlisted'
                              ? `WAITLIST #${entry.waitlistRank}`
                              : entry.stage.replace('_', ' ').toUpperCase()}
                          </span>
                        </div>
                        {(entry.slotLabel || entry.note) && (
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {entry.slotLabel ? `${entry.slotLabel}` : ''}
                            {entry.slotLabel && entry.note ? ' · ' : ''}
                            {entry.note ?? ''}
                          </div>
                        )}
                      </div>

                      {canMarkPlaced && (
                        <button
                          onClick={() => onMarkPlaced(s.id, role.id)}
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-2.5 py-1.5 transition"
                        >
                          <Award className="w-3.5 h-3.5" />
                          Mark Placed
                        </button>
                      )}
                    </div>
                  );
                })}

                {removedEntries.length > 0 && (
                  <div className="pt-1 space-y-1">
                    {removedEntries.map((entry) => {
                      const s = studentMap.get(entry.studentId);
                      if (!s) return null;
                      return (
                        <div
                          key={entry.id}
                          className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-1.5 flex items-center justify-between text-[11px] text-slate-400"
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
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Company Channel (Discussion + Pinned Updates Side Tab) */}
      {activeChannelRole && (
        <CompanyChannelPanel
          role={activeChannelRole}
          viewer={viewer}
          messages={state.chatMessages ?? []}
          updates={state.updates}
          onSendMessage={(roleId, text, group) => onSendMessage?.(roleId, text, group)}
          onPostOfficialUpdate={onBroadcastUpdate}
          onClose={() => setActiveChannelRole(null)}
        />
      )}

      {/* PoC Structured Broadcast Composer + Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handlePublishBroadcast}
          className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-indigo-600" />
              Structured Update Composer (Replaces WhatsApp Blasts)
            </h3>
            {broadcastSuccess && (
              <span className="text-xs font-semibold text-emerald-700">
                Synced to eligible students!
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <select
              value={composerRoleId}
              onChange={(e) => setComposerRoleId(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5"
            >
              {state.roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.company} — {r.roleTitle}
                </option>
              ))}
            </select>
            <select
              value={composerTargetGroup}
              onChange={(e) =>
                setComposerTargetGroup(
                  e.target.value as import('../types/placement').DiscussionGroup
                )
              }
              className="rounded-lg border border-slate-300 px-2.5 py-1.5"
            >
              <option value="general">General Group</option>
              <option value="test_sl">Test SL Group</option>
              <option value="gd_sl">GD SL Group</option>
              <option value="interview_sl">Interview SL Group</option>
            </select>
            <select
              value={composerKind}
              onChange={(e) => setComposerKind(e.target.value as 'action' | 'info')}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5"
            >
              <option value="action">Action Required (Has Deadline)</option>
              <option value="info">Passive FYI (PPT / Venue)</option>
            </select>
          </div>
          <input
            required
            value={composerTitle}
            onChange={(e) => setComposerTitle(e.target.value)}
            placeholder="e.g., Upload revised portfolio PDF before 10 PM"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input
              value={composerBody}
              onChange={(e) => setComposerBody(e.target.value)}
              placeholder="Optional instructions..."
              className="rounded-lg border border-slate-300 px-3 py-1.5"
            />
            {composerKind === 'action' && (
              <input
                value={composerDeadline}
                onChange={(e) => setComposerDeadline(e.target.value)}
                placeholder="Deadline label (e.g., Today 10 PM)"
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              />
            )}
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2"
          >
            Publish Targeted Update (Only Eligible Students Notified)
          </button>
        </form>

        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-slate-600" />
            Cascade Audit Log ({state.auditLog.length})
          </h3>
          {state.auditLog.length === 0 ? (
            <p className="text-xs text-slate-500">
              No placement cascades triggered yet. Click “Mark Placed” above to test real-time reconciliation.
            </p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {state.auditLog.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs"
                >
                  <div className="font-semibold text-slate-800">
                    {ev.placedStudentName} → {ev.winningCompany}
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    Removed from {ev.removedFrom.length} pipeline(s); promoted{' '}
                    {ev.promoted.length} waitlisted student(s).
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Cohort 00:00 Midnight Digest & T-10m Reminder Runbook */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-slate-700" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Automated 00:00 IST Digest &amp; T-10m Cohort Dispatcher
              </h3>
              <p className="text-xs text-slate-500">
                Triggers at 00:00 IST for all unplaced students with events + 10 mins before every round (excludes resume deadlines).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={runbookDate}
              onChange={(e) => setRunbookDate(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800"
            >
              <option value="2026-11-26">Nov 26, 2026</option>
              <option value="2026-11-27">Nov 27, 2026</option>
              <option value="2026-11-28">Nov 28, 2026</option>
              <option value="2026-11-29">Nov 29, 2026</option>
              <option value="2026-11-30">Nov 30, 2026</option>
              <option value="2026-12-01">Dec 1, 2026 (Day 1)</option>
              <option value="2026-12-02">Dec 2, 2026 (Day 2)</option>
              <option value="2026-12-03">Dec 3, 2026 (Day 3)</option>
            </select>

            {onDispatchNotifications && (
              <button
                type="button"
                disabled={cohortRunbook.midnightDigests.length === 0}
                onClick={() => {
                  const nowIso = new Date().toISOString();
                  const batchLogs: NotificationDispatchLog[] =
                    cohortRunbook.midnightDigests.map((d) => ({
                      id: `log-cohort-mid-${d.studentId}-${Date.now()}`,
                      studentId: d.studentId,
                      studentName: d.studentName,
                      phone: d.phone,
                      channel: d.channel,
                      kind: 'midnight_digest',
                      scheduledDateKey: runbookDate,
                      triggerTimeLabel: '00:00 IST',
                      messageBody: d.messageBody,
                      status: 'sent',
                      dispatchedAtIso: nowIso,
                    }));
                  onDispatchNotifications(batchLogs);
                  setCohortToast(
                    `Dispatched 00:00 IST calendar digest to ${batchLogs.length} student(s) for ${runbookDate}.`
                  );
                  setTimeout(() => setCohortToast(null), 3500);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold px-3 py-1.5 transition"
              >
                <Send className="w-3.5 h-3.5" />
                Run 00:00 Batch ({cohortRunbook.midnightDigests.length})
              </button>
            )}
          </div>
        </div>

        {cohortToast && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            {cohortToast}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 space-y-2">
            <div className="font-semibold text-slate-900">
              00:00 IST Batch Recipients ({cohortRunbook.midnightDigests.length})
            </div>
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {cohortRunbook.midnightDigests.map((d) => (
                <div
                  key={d.studentId}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-2 flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold text-slate-900">{d.studentName}</span>{' '}
                    <span className="font-mono text-[11px] text-slate-500">
                      ({d.phone} · {d.channel.toUpperCase()})
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-indigo-700">
                    {d.events.length} event(s)
                  </span>
                </div>
              ))}
              {cohortRunbook.midnightDigests.length === 0 && (
                <div className="text-slate-500 py-2">No unplaced students have rounds on {runbookDate}.</div>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 space-y-2">
            <div className="font-semibold text-slate-900">
              Individual T-10m Event Alerts ({cohortRunbook.tenMinReminders.length})
            </div>
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {cohortRunbook.tenMinReminders.map((rem) => (
                <div
                  key={rem.id}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-2 flex items-center justify-between gap-2"
                >
                  <div className="truncate">
                    <span className="font-mono font-semibold text-slate-900">
                      {rem.triggerTime24}
                    </span>{' '}
                    · <span className="font-semibold text-slate-800">{rem.studentName}</span>{' '}
                    <span className="text-slate-500">
                      ({rem.event.typeLabel} · {rem.event.company})
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-500 shrink-0">
                    {rem.phone}
                  </span>
                </div>
              ))}
              {cohortRunbook.tenMinReminders.length === 0 && (
                <div className="text-slate-500 py-2">No individual T-10m alerts scheduled on {runbookDate}.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

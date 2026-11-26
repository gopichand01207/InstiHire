import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Lock,
  MapPin,
  MessageSquare,
  Pin,
  Search,
  Send,
} from 'lucide-react';
import { evaluateEligibility } from '../engine/eligibility';
import {
  canAccessDiscussionGroup,
  DISCUSSION_GROUPS,
  formatSelectionSummary,
  getDiscussionGroupLabel,
  hasCompanySelection,
} from '../engine/selections';
import {
  CompanyChatMessage,
  CompanyRole,
  DiscussionGroup,
  PipelineEntry,
  PlacementUpdate,
  SourceChannel,
  StudentProfile,
} from '../types/placement';
import { CompanyJobDetailsPanel } from './CompanyJobDetailsPanel';

interface UpdatesWorkspaceProps {
  student: StudentProfile;
  roles: CompanyRole[];
  pipeline: PipelineEntry[];
  updates: PlacementUpdate[];
  chatMessages: CompanyChatMessage[];
  initialRoleId?: string | null;
  onSendMessage: (roleId: string, text: string, group?: DiscussionGroup) => void;
  onToggleComplete: (updateId: string) => void;
  onOpenGForm: (gformId: string, updateId: string) => void;
  onJumpToInbox: () => void;
}

type ScopeFilter = 'all' | 'eligible' | 'applied' | 'selections';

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

export const UpdatesWorkspace: React.FC<UpdatesWorkspaceProps> = ({
  student,
  roles,
  pipeline,
  updates,
  chatMessages,
  initialRoleId,
  onSendMessage,
  onToggleComplete,
  onOpenGForm,
  onJumpToInbox,
}) => {
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    initialRoleId ?? roles[0]?.id ?? ''
  );
  const [activeGroup, setActiveGroup] = useState<DiscussionGroup>('general');
  const [draftMessage, setDraftMessage] = useState('');
  const [showJaf, setShowJaf] = useState(false);

  useEffect(() => {
    if (initialRoleId) {
      setSelectedRoleId(initialRoleId);
      setScope('all');
      setActiveGroup('general');
      setShowJaf(false);
    }
  }, [initialRoleId]);

  const studentPipelineByRole = new Map<string, PipelineEntry>();
  for (const entry of pipeline) {
    if (entry.studentId === student.id) {
      studentPipelineByRole.set(entry.roleId, entry);
    }
  }

  const catalog = roles.map((role) => {
    const eligibility = evaluateEligibility(student, role);
    const pipelineEntry = studentPipelineByRole.get(role.id);
    const isApplied = Boolean(pipelineEntry);
    const hasSelection = hasCompanySelection(pipelineEntry);
    return { role, eligibility, pipelineEntry, isApplied, hasSelection };
  });

  const filteredCatalog = catalog.filter(({ role, eligibility, isApplied, hasSelection }) => {
    if (scope === 'eligible' && !eligibility.eligible) return false;
    if (scope === 'applied' && !isApplied) return false;
    if (scope === 'selections' && !hasSelection) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      role.company.toLowerCase().includes(q) ||
      role.roleTitle.toLowerCase().includes(q)
    );
  });

  const activeItem =
    filteredCatalog.find((i) => i.role.id === selectedRoleId) ??
    filteredCatalog[0] ??
    null;

  const isGroupUnlocked = activeItem
    ? canAccessDiscussionGroup(activeGroup, 'student', activeItem.pipelineEntry)
    : false;

  // Linked Important Updates filtered by the selected discussion/selection group
  const selectedGroupUpdates = activeItem
    ? updates
        .filter(
          (u) =>
            u.roleId === activeItem.role.id &&
            (u.targetGroup ?? 'general') === activeGroup
        )
        .sort((a, b) => {
          if (a.kind !== b.kind) return a.kind === 'action' ? -1 : 1;
          return Date.parse(b.receivedAtIso) - Date.parse(a.receivedAtIso);
        })
    : [];

  // Linked Student Discussion filtered by the selected discussion/selection group
  const selectedGroupMessages = activeItem
    ? chatMessages.filter(
        (m) =>
          m.roleId === activeItem.role.id &&
          (m.group ?? 'general') === activeGroup
      )
    : [];

  const countGroupUpdates = (roleId: string, group: DiscussionGroup) =>
    updates.filter(
      (u) => u.roleId === roleId && (u.targetGroup ?? 'general') === group
    ).length;

  const countGroupMessages = (roleId: string, group: DiscussionGroup) =>
    chatMessages.filter(
      (m) => m.roleId === roleId && (m.group ?? 'general') === group
    ).length;

  const countAccessibleUpdates = (roleId: string, entry?: PipelineEntry) =>
    updates.filter((u) => {
      if (u.roleId !== roleId) return false;
      return canAccessDiscussionGroup(u.targetGroup ?? 'general', 'student', entry);
    }).length;

  const countAccessibleMessages = (roleId: string, entry?: PipelineEntry) =>
    chatMessages.filter((m) => {
      if (m.roleId !== roleId) return false;
      return canAccessDiscussionGroup(m.group ?? 'general', 'student', entry);
    }).length;

  const handleCta = (update: PlacementUpdate) => {
    if (update.ctaType === 'gform' && update.gformId) {
      onOpenGForm(update.gformId, update.id);
    } else if (update.ctaType === 'test_link') {
      onJumpToInbox();
    } else {
      onToggleComplete(update.id);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem || !isGroupUnlocked || !draftMessage.trim()) return;
    onSendMessage(activeItem.role.id, draftMessage.trim(), activeGroup);
    setDraftMessage('');
  };

  return (
    <div className="space-y-4">
      {/* Header + Scope Filters including Selections */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-900">
            Company Updates &amp; Discussions
          </h2>
          <p className="text-xs text-zinc-500">
            Round tabs (General, Test SL, GD SL, Interview SL) sync both Important Updates and Student Discussion
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center rounded-lg bg-zinc-100 p-0.5 border border-zinc-200/70">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                scope === 'all'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              All ({roles.length})
            </button>
            <button
              type="button"
              onClick={() => setScope('eligible')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                scope === 'eligible'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              Eligible ({catalog.filter((c) => c.eligibility.eligible).length})
            </button>
            <button
              type="button"
              onClick={() => setScope('applied')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                scope === 'applied'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              Applied ({catalog.filter((c) => c.isApplied).length})
            </button>
            <button
              type="button"
              onClick={() => setScope('selections')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                scope === 'selections'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              Selections ({catalog.filter((c) => c.hasSelection).length})
            </button>
          </div>

          <div className="relative w-44">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter companies..."
              className="w-full rounded-lg border border-zinc-200 bg-white pl-8 pr-2.5 py-1 text-xs text-zinc-800 focus:outline-none focus:border-zinc-400"
            />
          </div>
        </div>
      </div>

      {/* MASTER-DETAIL WORKSPACE:
          [Leftmost] Companies List (3 cols)
          [Right 9 cols] Shared Company Header + Linked Round Tabs -> [Middle: Important Updates] | [Rightmost: Student Discussion]
      */}
      <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/80 min-h-[580px]">
        {/* LEFTMOST (3 cols): Companies List */}
        <aside className="lg:col-span-3 flex flex-col bg-white">
          <div className="px-4 py-3 border-b border-zinc-100 bg-zinc-50/50 flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-700">
              Companies ({filteredCatalog.length})
            </span>
            <span className="text-[11px] text-zinc-400 capitalize">{scope}</span>
          </div>

          <div className="divide-y divide-zinc-100 max-h-[560px] overflow-y-auto">
            {filteredCatalog.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-400">
                No companies in this filter yet.
              </div>
            ) : (
              filteredCatalog.map(({ role, eligibility, pipelineEntry, isApplied }) => {
                const isSelected = activeItem?.role.id === role.id;
                const selectionLabel = formatSelectionSummary(pipelineEntry);
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => {
                      setSelectedRoleId(role.id);
                      setActiveGroup('general');
                      setShowJaf(false);
                    }}
                    className={`w-full text-left px-4 py-3 transition flex flex-col gap-1 ${
                      isSelected
                        ? 'bg-zinc-900 text-white'
                        : 'hover:bg-zinc-50 text-zinc-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{role.company}</span>
                      <span
                        className={`text-[10px] font-medium shrink-0 ${
                          isSelected ? 'text-zinc-300' : 'text-zinc-500'
                        }`}
                      >
                        {role.ctcTotal.split(' ')[0]}
                      </span>
                    </div>

                    <div
                      className={`text-[11px] truncate ${
                        isSelected ? 'text-zinc-300' : 'text-zinc-500'
                      }`}
                    >
                      {role.roleTitle}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      {selectionLabel ? (
                        <span
                          className={`text-[10px] font-medium px-1.5 py-0.2 rounded truncate ${
                            isSelected
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {selectionLabel}
                        </span>
                      ) : isApplied && pipelineEntry ? (
                        <span
                          className={`text-[10px] font-medium px-1.5 py-0.2 rounded ${
                            isSelected
                              ? 'bg-white/15 text-white'
                              : 'bg-zinc-100 text-zinc-700'
                          }`}
                        >
                          {formatStageLabel(pipelineEntry)}
                        </span>
                      ) : eligibility.eligible ? (
                        <span
                          className={`text-[10px] font-medium ${
                            isSelected ? 'text-emerald-300' : 'text-emerald-700'
                          }`}
                        >
                          Open · Eligible
                        </span>
                      ) : (
                        <span className="text-[10px] text-zinc-400">Ineligible</span>
                      )}

                      <span
                        className={`text-[10px] font-mono shrink-0 ${
                          isSelected ? 'text-zinc-300' : 'text-zinc-400'
                        }`}
                      >
                        {countAccessibleUpdates(role.id, pipelineEntry)}u ·{' '}
                        {countAccessibleMessages(role.id, pipelineEntry)}m
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT 9 COLS: Linked Company Header + Selection Round Bar -> Important Updates | Student Discussion */}
        <div className="lg:col-span-9 flex flex-col">
          {!activeItem ? (
            <div className="flex-1 flex items-center justify-center p-8 text-xs text-zinc-400">
              Select a company on the left to view updates and discussions.
            </div>
          ) : (
            <>
              {/* Shared Selected Company Header + Linked Selection Group Tabs */}
              <div className="px-5 py-3.5 border-b border-zinc-200/80 bg-zinc-50/50 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-zinc-900">
                        {activeItem.role.company}
                      </h3>
                      <span className="text-zinc-300">·</span>
                      <span className="text-xs text-zinc-600">
                        {activeItem.role.roleTitle}
                      </span>
                      <span className="text-zinc-300">·</span>
                      <span className="text-xs font-medium text-zinc-800">
                        {activeItem.role.ctcTotal}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 mt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {activeItem.role.location}
                      </span>
                      <span>· CGPA ≥ {activeItem.role.minCgpa.toFixed(1)}</span>
                      {activeItem.pipelineEntry?.slotLabel && (
                        <span className="text-emerald-700 font-medium">
                          · Slot: {activeItem.pipelineEntry.slotLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  {activeItem.role.jobDetails && (
                    <button
                      type="button"
                      onClick={() => setShowJaf((v) => !v)}
                      className="px-2.5 py-1 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 hover:text-zinc-900 transition"
                    >
                      {showJaf ? 'Hide JAF' : 'JAF & Salary'}
                    </button>
                  )}
                </div>

                {/* Schedule Strip: Resume Deadline | PPT | Test | GD | Interview Date */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-0.5">
                  <div className="rounded-lg border border-zinc-200/80 bg-white px-2.5 py-1.5">
                    <div className="text-[10px] text-zinc-400">Resume Deadline</div>
                    <div className="text-[11px] font-medium text-zinc-800 truncate">
                      {activeItem.role.resumeDeadline ?? 'TBD'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-zinc-200/80 bg-white px-2.5 py-1.5">
                    <div className="text-[10px] text-zinc-400">PPT</div>
                    <div className="text-[11px] font-medium text-zinc-800 truncate">
                      {activeItem.role.pptSchedule ?? '-'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-zinc-200/80 bg-white px-2.5 py-1.5">
                    <div className="text-[10px] text-zinc-400">Test</div>
                    <div className="text-[11px] font-medium text-zinc-800 truncate">
                      {activeItem.role.testSchedule ?? '-'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-zinc-200/80 bg-white px-2.5 py-1.5">
                    <div className="text-[10px] text-zinc-400">GD</div>
                    <div className="text-[11px] font-medium text-zinc-800 truncate">
                      {activeItem.role.gdSchedule ??
                        (activeItem.role.jobDetails?.groupDiscussion ? 'Yes' : 'No')}
                    </div>
                  </div>
                  <div className="rounded-lg border border-zinc-200/80 bg-white px-2.5 py-1.5">
                    <div className="text-[10px] text-zinc-400">Interview Date</div>
                    <div className="text-[11px] font-medium text-zinc-800 truncate">
                      {activeItem.role.interviewSchedule ?? 'TBD'}
                    </div>
                  </div>
                </div>

                {/* Linked Round Selector governing BOTH Important Updates & Student Discussion */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {DISCUSSION_GROUPS.map((grp) => {
                    const unlocked = canAccessDiscussionGroup(
                      grp,
                      'student',
                      activeItem.pipelineEntry
                    );
                    const isActive = activeGroup === grp;
                    const uCount = unlocked
                      ? countGroupUpdates(activeItem.role.id, grp)
                      : null;
                    const mCount = unlocked
                      ? countGroupMessages(activeItem.role.id, grp)
                      : null;

                    return (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setActiveGroup(grp)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                          isActive
                            ? 'bg-zinc-900 text-white shadow-sm'
                            : unlocked
                            ? 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                            : 'bg-zinc-100 border border-zinc-200/70 text-zinc-400 hover:text-zinc-600'
                        }`}
                      >
                        {!unlocked && <Lock className="w-3 h-3" />}
                        <span>{getDiscussionGroupLabel(grp)}</span>
                        {unlocked && uCount !== null && mCount !== null && (
                          <span
                            className={`text-[10px] font-mono ${
                              isActive ? 'text-zinc-300' : 'text-zinc-400'
                            }`}
                          >
                            {uCount}u · {mCount}m
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Linked 2-Pane Body: Middle Important Updates + Rightmost Student Discussion */}
              {!isGroupUnlocked ? (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-2.5 bg-[#FAFAFA]">
                  <div className="w-10 h-10 rounded-full bg-zinc-200/70 flex items-center justify-center text-zinc-500">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-semibold text-zinc-800">
                    {activeItem.role.company} · {getDiscussionGroupLabel(activeGroup)}{' '}
                    Updates &amp; Discussion Locked
                  </div>
                  <p className="text-xs text-zinc-500 max-w-sm leading-relaxed">
                    Both official <strong>{getDiscussionGroupLabel(activeGroup)}</strong>{' '}
                    updates and the student discussion channel are visible only to students
                    who received that selection for {activeItem.role.company}.
                  </p>
                </div>
              ) : (
                <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/80">
                  {/* MIDDLE (5 of 9 cols): Important Updates for this Round */}
                  <section className="lg:col-span-5 flex flex-col bg-white">
                    <div className="px-4 py-2.5 border-b border-zinc-100 bg-zinc-50/40 flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-700 inline-flex items-center gap-1.5">
                        <Pin className="w-3.5 h-3.5 text-zinc-500" />
                        Important Updates · {getDiscussionGroupLabel(activeGroup)} (
                        {selectedGroupUpdates.length})
                      </span>
                      <span className="text-[10px] text-zinc-400">PoC &amp; Admin</span>
                    </div>

                    <div className="divide-y divide-zinc-100 max-h-[450px] overflow-y-auto">
                      {selectedGroupUpdates.length === 0 ? (
                        <div className="p-6 text-center text-xs text-zinc-400">
                          No official updates pinned under{' '}
                          {getDiscussionGroupLabel(activeGroup)} yet.
                        </div>
                      ) : (
                        selectedGroupUpdates.map((upd) => {
                          const isCompleted = upd.completedByStudentIds.includes(
                            student.id
                          );
                          return (
                            <div
                              key={upd.id}
                              className={`p-4 space-y-1.5 ${
                                isCompleted ? 'opacity-60' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="inline-flex items-center gap-1.5 font-medium text-zinc-700">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isCompleted
                                        ? 'bg-emerald-500'
                                        : upd.kind === 'action'
                                        ? 'bg-rose-500'
                                        : 'bg-zinc-400'
                                    }`}
                                  />
                                  {upd.kind === 'action'
                                    ? 'Action Required'
                                    : 'Official Notice'}
                                </span>
                                <span className="text-zinc-400">
                                  {upd.deadlineLabel
                                    ? `Due ${upd.deadlineLabel}`
                                    : upd.receivedAtLabel}
                                </span>
                              </div>

                              <div className="flex items-start justify-between gap-2">
                                <h4 className="text-xs font-semibold text-zinc-900 leading-snug">
                                  {upd.title}
                                </h4>
                                {upd.kind === 'action' && (
                                  <button
                                    type="button"
                                    onClick={() => onToggleComplete(upd.id)}
                                    title={isCompleted ? 'Completed' : 'Mark done'}
                                    className={`shrink-0 w-6 h-6 rounded-md border flex items-center justify-center transition ${
                                      isCompleted
                                        ? 'bg-zinc-900 border-zinc-900 text-white'
                                        : 'border-zinc-200 text-zinc-400 hover:text-zinc-900'
                                    }`}
                                  >
                                    <Check className="w-3 h-3" />
                                  </button>
                                )}
                              </div>

                              <p className="text-xs text-zinc-500 leading-relaxed">
                                {upd.body}
                              </p>

                              <div className="flex items-center justify-between gap-2 pt-1">
                                <span className="text-[10px] text-zinc-400">
                                  {upd.channels
                                    .map((ch) => CHANNEL_LABEL[ch])
                                    .join(' · ')}
                                </span>
                                {upd.ctaType !== 'none' && !isCompleted && (
                                  <button
                                    type="button"
                                    onClick={() => handleCta(upd)}
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-900 hover:underline"
                                  >
                                    {upd.ctaLabel ?? 'Open'}
                                    <ArrowUpRight className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </section>

                  {/* RIGHTMOST (7 of 9 cols): Student Discussion for this Round */}
                  <section className="lg:col-span-7 flex flex-col justify-between bg-[#FAFAFA]">
                    <div className="px-4 py-2.5 border-b border-zinc-100 bg-zinc-50/40 flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-700 inline-flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-zinc-500" />
                        Student Discussion · {getDiscussionGroupLabel(activeGroup)}
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        {selectedGroupMessages.length} msg
                        {selectedGroupMessages.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="flex-1 p-4 space-y-3 max-h-[395px] overflow-y-auto">
                      {selectedGroupMessages.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-center py-12 text-xs text-zinc-400">
                          No messages yet in {activeItem.role.company} (
                          {getDiscussionGroupLabel(activeGroup)}). Start the conversation
                          below.
                        </div>
                      ) : (
                        selectedGroupMessages.map((msg) => {
                          const isOwn = msg.senderId === student.id;
                          return (
                            <div
                              key={msg.id}
                              className={`flex flex-col ${
                                isOwn ? 'items-end' : 'items-start'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 mb-1 text-[10px] text-zinc-400">
                                <span className="font-medium text-zinc-600">
                                  {msg.senderName}
                                </span>
                                {msg.senderRole !== 'student' ? (
                                  <span className="uppercase px-1.5 py-0.2 rounded bg-zinc-200 text-zinc-800 font-semibold">
                                    {msg.senderRole}
                                  </span>
                                ) : (
                                  msg.senderRoll && (
                                    <span className="font-mono">{msg.senderRoll}</span>
                                  )
                                )}
                                <span>· {msg.timestampLabel}</span>
                              </div>
                              <div
                                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                                  isOwn
                                    ? 'bg-zinc-900 text-white rounded-br-sm'
                                    : msg.senderRole === 'poc' ||
                                      msg.senderRole === 'admin'
                                    ? 'bg-white border border-zinc-300 text-zinc-900 rounded-bl-sm'
                                    : 'bg-white border border-zinc-200 text-zinc-800 rounded-bl-sm'
                                }`}
                              >
                                {msg.text}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <form
                      onSubmit={handleSend}
                      className="p-3 border-t border-zinc-200/80 bg-white flex items-center gap-2"
                    >
                      <input
                        value={draftMessage}
                        onChange={(e) => setDraftMessage(e.target.value)}
                        placeholder={`Message ${
                          activeItem.role.company
                        } · ${getDiscussionGroupLabel(activeGroup)}...`}
                        className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-400"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-3.5 py-2 transition"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Send
                      </button>
                    </form>
                  </section>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {showJaf && activeItem && <CompanyJobDetailsPanel role={activeItem.role} />}
    </div>
  );
};

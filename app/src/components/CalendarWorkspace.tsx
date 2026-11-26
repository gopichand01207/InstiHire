import React, { useMemo, useState } from 'react';
import {
  BellRing,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  MapPin,
  MessageSquare,
  Send,
  Smartphone,
} from 'lucide-react';
import {
  buildCalendarEvents,
  CalendarEvent,
  CalendarEventType,
  CalendarScope,
  format24HourAxis,
  getWeekDays,
  layoutDayEventsFor24HrGrid,
} from '../engine/calendar';
import { evaluateEligibility } from '../engine/eligibility';
import {
  buildMidnightDigestForStudent,
  buildTenMinuteRemindersForStudent,
  getEffectiveNotificationPrefs,
} from '../engine/notifications';
import {
  CompanyRole,
  NotificationDispatchLog,
  PipelineEntry,
  StudentProfile,
} from '../types/placement';
import { CompanyBriefModal, ProfileJafModal } from './RoleAndCompanyModals';

interface CalendarWorkspaceProps {
  student: StudentProfile;
  roles: CompanyRole[];
  pipeline: PipelineEntry[];
  scope: CalendarScope;
  dispatchLogs?: NotificationDispatchLog[];
  onChangeScope: (scope: CalendarScope) => void;
  onApplyRole?: (roleId: string) => void;
  onOpenUpdatesForRole?: (roleId: string) => void;
  onOpenAlertSettings?: () => void;
  onDispatchNotifications?: (logs: NotificationDispatchLog[]) => void;
}

interface WeekSpec {
  startIso: string;
  label: string;
}

const WEEKS: WeekSpec[] = [
  { startIso: '2026-11-22', label: 'Nov 22 – Nov 28, 2026' },
  { startIso: '2026-11-29', label: 'Nov 29 – Dec 5, 2026' },
];

const HOURS_24 = Array.from({ length: 24 }, (_, h) => h);
const HOUR_HEIGHT_PX = 48; // 24 * 48 = 1152px full 24-hr height

const TYPE_CARD_STYLE: Record<CalendarEventType, string> = {
  ppt: 'bg-sky-50 border-sky-300 text-sky-950 hover:bg-sky-100/90',
  test: 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100/90',
  gd: 'bg-violet-50 border-violet-300 text-violet-950 hover:bg-violet-100/90',
  interview: 'bg-emerald-50 border-emerald-300 text-emerald-950 hover:bg-emerald-100/90',
};

const TYPE_TAG_STYLE: Record<CalendarEventType, string> = {
  ppt: 'bg-sky-600 text-white',
  test: 'bg-amber-600 text-white',
  gd: 'bg-violet-600 text-white',
  interview: 'bg-emerald-600 text-white',
};

export const CalendarWorkspace: React.FC<CalendarWorkspaceProps> = ({
  student,
  roles,
  pipeline,
  scope,
  dispatchLogs = [],
  onChangeScope,
  onApplyRole,
  onOpenUpdatesForRole,
  onOpenAlertSettings,
  onDispatchNotifications,
}) => {
  const [weekIndex, setWeekIndex] = useState<number>(0); // 0 = Nov 22–28, 1 = Nov 29–Dec 5
  const [typeFilter, setTypeFilter] = useState<CalendarEventType | 'all'>('all');
  const [digestDateKey, setDigestDateKey] = useState<string>('2026-11-26');
  const [dispatchToast, setDispatchToast] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [activeModal, setActiveModal] = useState<{
    kind: 'company' | 'jaf';
    role: CompanyRole;
    isEligible: boolean;
    isApplied: boolean;
  } | null>(null);

  const myEvents = useMemo(
    () => buildCalendarEvents(student, roles, pipeline, 'my'),
    [student, roles, pipeline]
  );
  const fullEvents = useMemo(
    () => buildCalendarEvents(student, roles, pipeline, 'full'),
    [student, roles, pipeline]
  );

  const scopedEvents = scope === 'my' ? myEvents : fullEvents;

  const filteredEvents = useMemo(() => {
    return scopedEvents.filter((ev) => {
      if (typeFilter !== 'all' && ev.type !== typeFilter) return false;
      return true;
    });
  }, [scopedEvents, typeFilter]);

  const weekSpec = WEEKS[weekIndex];
  const weekDays = useMemo(() => getWeekDays(weekSpec.startIso), [weekSpec.startIso]);

  const weekEventCount = useMemo(() => {
    const keys = new Set(weekDays.map((d) => d.dateKey));
    return filteredEvents.filter((ev) => keys.has(ev.dateKey)).length;
  }, [filteredEvents, weekDays]);

  const positionedByDay = useMemo(() => {
    const map = new Map<string, ReturnType<typeof layoutDayEventsFor24HrGrid>>();
    for (const day of weekDays) {
      const dayEvents = filteredEvents.filter((ev) => ev.dateKey === day.dateKey);
      map.set(day.dateKey, layoutDayEventsFor24HrGrid(dayEvents));
    }
    return map;
  }, [weekDays, filteredEvents]);

  const countByType = useMemo(() => {
    const counts: Record<CalendarEventType, number> = {
      ppt: 0,
      test: 0,
      gd: 0,
      interview: 0,
    };
    for (const ev of scopedEvents) counts[ev.type] += 1;
    return counts;
  }, [scopedEvents]);

  const openRoleModal = (roleId: string, kind: 'company' | 'jaf') => {
    const role = roles.find((r) => r.id === roleId);
    if (!role) return;
    const eligibility = evaluateEligibility(student, role);
    const entry = pipeline.find(
      (p) => p.roleId === role.id && p.studentId === student.id
    );
    const isApplied = Boolean(entry && entry.stage !== 'removed_one_offer');
    setActiveModal({
      kind,
      role,
      isEligible: eligibility.eligible,
      isApplied,
    });
  };

  const scrollContainerDefaultHour = 7; // 07:00 near current local time while 00:00-23:00 are all in DOM & scrollable

  return (
    <div className="space-y-4">
      {/* Header & My/Full Switch */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-zinc-900">
              {scope === 'my' ? 'My Calendar' : 'Full Calendar'}
            </h1>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600">
              Weekly · 24-Hr View
            </span>
          </div>
          <p className="text-xs text-zinc-500 mt-0.5">
            {scope === 'my'
              ? 'Full 24-hour weekly timeline of PPTs, tests, GDs, and personal interview slots for your registered & shortlisted roles.'
              : 'Full 24-hour weekly timeline across all companies — PPTs, tests, GDs, and interviews.'}{' '}
            Resume deadlines are excluded.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-zinc-100 p-0.5 border border-zinc-200/70 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => {
              onChangeScope('my');
              setSelectedEvent(null);
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
              scope === 'my'
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            My Calendar ({myEvents.length})
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeScope('full');
              setSelectedEvent(null);
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
              scope === 'full'
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Full Calendar ({fullEvents.length})
          </button>
        </div>
      </div>

      {/* Filters + Week Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All Rounds (${scopedEvents.length})` },
              { id: 'ppt', label: `PPT (${countByType.ppt})` },
              { id: 'test', label: `Tests (${countByType.test})` },
              { id: 'gd', label: `GD (${countByType.gd})` },
              { id: 'interview', label: `Interviews (${countByType.interview})` },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setTypeFilter(chip.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                typeFilter === chip.id
                  ? 'bg-zinc-900 text-white border-zinc-900'
                  : 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900 hover:bg-zinc-50'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Week Navigation */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWeekIndex(0)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
              weekIndex === 0
                ? 'border-zinc-900 bg-zinc-900 text-white'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            This Week (Nov 22–28)
          </button>
          <button
            type="button"
            onClick={() => setWeekIndex(1)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
              weekIndex === 1
                ? 'border-zinc-900 bg-zinc-900 text-white'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            Placement Week (Nov 29–Dec 5)
          </button>
          <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setWeekIndex((w) => Math.max(0, w - 1))}
              disabled={weekIndex === 0}
              aria-label="Previous week"
              className="p-1.5 text-zinc-600 hover:text-zinc-900 disabled:opacity-40 transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setWeekIndex((w) => Math.min(WEEKS.length - 1, w + 1))}
              disabled={weekIndex === WEEKS.length - 1}
              aria-label="Next week"
              className="p-1.5 text-zinc-600 hover:text-zinc-900 disabled:opacity-40 border-l border-zinc-200 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Selected Event Quick Bar (when an event block is clicked) */}
      {selectedEvent && (
        <div className="rounded-xl border border-zinc-300 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded ${TYPE_TAG_STYLE[selectedEvent.type]}`}
              >
                {selectedEvent.typeLabel}
              </span>
              <span className="text-xs font-semibold text-zinc-900">
                {selectedEvent.company} — {selectedEvent.roleTitle}
              </span>
              <span className="text-xs text-zinc-500 inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {selectedEvent.dateLabel} · {selectedEvent.timeLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600">
              {selectedEvent.venueOrMode && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-zinc-400" />
                  {selectedEvent.venueOrMode}
                </span>
              )}
              {selectedEvent.personalSlot && (
                <span className="font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  Your Slot: {selectedEvent.personalSlot}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openRoleModal(selectedEvent.roleId, 'jaf')}
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-3 py-1.5 transition"
            >
              <FileText className="w-3.5 h-3.5" />
              Job Details (JAF)
            </button>
            {onOpenUpdatesForRole && (
              <button
                type="button"
                onClick={() => onOpenUpdatesForRole(selectedEvent.roleId)}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-medium px-3 py-1.5 transition"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Updates &amp; Chat
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-500 hover:text-zinc-900"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Full 24-Hour Weekly Calendar Grid */}
      <section className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
        {/* Week Title Strip */}
        <div className="px-4 py-2.5 border-b border-zinc-200 bg-zinc-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-zinc-900">
            <CalendarIcon className="w-4 h-4 text-zinc-500" />
            <span>{weekSpec.label}</span>
            <span className="text-[11px] font-normal text-zinc-500">
              · {weekEventCount} events this week · 00:00–24:00 (24-Hr Full View)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-500" /> PPT
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500" /> Test
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-violet-500" /> GD
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" /> Interview
            </span>
          </div>
        </div>

        {/* Horizontally scrollable on narrow viewports so 7 day columns stay wide & readable */}
        <div className="overflow-x-auto">
          <div className="min-w-[920px]">
            {/* Sticky Day Column Headers */}
            <div className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))] border-b border-zinc-200 bg-white">
              <div className="px-2 py-3 text-[10px] font-medium text-zinc-400 uppercase tracking-wider border-r border-zinc-200 flex items-end justify-end">
                IST 24h
              </div>
              {weekDays.map((day) => {
                const isToday = day.dateKey === '2026-11-26';
                const count = (positionedByDay.get(day.dateKey) ?? []).length;
                return (
                  <div
                    key={day.dateKey}
                    className={`px-2.5 py-2.5 border-r last:border-r-0 border-zinc-200 text-center ${
                      isToday ? 'bg-zinc-900 text-white' : 'bg-zinc-50/40'
                    }`}
                  >
                    <div
                      className={`text-[10px] font-medium uppercase tracking-wider ${
                        isToday ? 'text-zinc-300' : 'text-zinc-500'
                      }`}
                    >
                      {day.dayShort}
                    </div>
                    <div className="mt-0.5 flex items-center justify-center gap-1.5">
                      <span
                        className={`text-sm font-semibold ${
                          isToday ? 'text-white' : 'text-zinc-900'
                        }`}
                      >
                        {day.monthShort} {day.dayNum}
                      </span>
                      {count > 0 && (
                        <span
                          className={`text-[10px] font-mono px-1.5 rounded-full ${
                            isToday
                              ? 'bg-zinc-700 text-zinc-100'
                              : 'bg-zinc-200/80 text-zinc-700'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 24-Hour Full Vertical Timeline Grid (00:00 to 23:00) */}
            <div
              className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))] relative"
              style={{ height: `${24 * HOUR_HEIGHT_PX}px` }}
              data-default-scroll-hour={scrollContainerDefaultHour}
            >
              {/* Left 24-Hr Time Ruler */}
              <div className="relative border-r border-zinc-200 bg-zinc-50/40 select-none">
                {HOURS_24.map((h) => (
                  <div
                    key={h}
                    className="border-b border-zinc-100 pr-2 text-right text-[10px] font-mono text-zinc-500 flex items-start justify-end pt-1"
                    style={{ height: `${HOUR_HEIGHT_PX}px` }}
                  >
                    {format24HourAxis(h)}
                  </div>
                ))}
              </div>

              {/* 7 Day Columns with 24-Hr Slot Lines & Positioned Event Blocks */}
              {weekDays.map((day) => {
                const dayPositioned = positionedByDay.get(day.dateKey) ?? [];
                const isToday = day.dateKey === '2026-11-26';

                return (
                  <div
                    key={day.dateKey}
                    className={`relative border-r last:border-r-0 border-zinc-200 ${
                      isToday ? 'bg-zinc-50/40' : 'bg-white'
                    }`}
                  >
                    {/* 24 hour guide rows */}
                    {HOURS_24.map((h) => (
                      <div
                        key={h}
                        className="border-b border-zinc-100"
                        style={{ height: `${HOUR_HEIGHT_PX}px` }}
                      />
                    ))}

                    {/* Current Time Marker (~07:00 IST) on Today */}
                    {isToday && (
                      <div
                        className="absolute left-0 right-0 z-10 pointer-events-none flex items-center"
                        style={{ top: `${7 * HOUR_HEIGHT_PX}px` }}
                      >
                        <span className="w-2 h-2 -ml-1 rounded-full bg-rose-500" />
                        <div className="flex-1 h-[1.5px] bg-rose-500/80" />
                      </div>
                    )}

                    {/* Positioned Event Flashcards */}
                    {dayPositioned.map(({ event, laneIndex, laneCount }) => {
                      const topPx = event.startHour * HOUR_HEIGHT_PX + 2;
                      const heightPx = Math.max(
                        event.durationHours * HOUR_HEIGHT_PX - 4,
                        44
                      );
                      const widthPct = 100 / laneCount;
                      const leftPct = laneIndex * widthPct;
                      const isSelected = selectedEvent?.id === event.id;

                      return (
                        <button
                          key={event.id}
                          type="button"
                          onClick={() => setSelectedEvent(event)}
                          onDoubleClick={() => openRoleModal(event.roleId, 'jaf')}
                          style={{
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                            left: `calc(${leftPct}% + 3px)`,
                            width: `calc(${widthPct}% - 6px)`,
                          }}
                          className={`absolute z-20 rounded-lg border px-2 py-1 text-left transition overflow-hidden flex flex-col justify-between shadow-xs ${TYPE_CARD_STYLE[event.type]} ${
                            isSelected ? 'ring-2 ring-zinc-900 shadow-md z-30' : ''
                          }`}
                          title={`${event.typeLabel}: ${event.company} — ${event.roleTitle} (${event.timeLabel})`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`text-[9px] font-semibold px-1.5 py-0.2 rounded ${TYPE_TAG_STYLE[event.type]}`}
                              >
                                {event.typeLabel}
                              </span>
                              <span className="text-[10px] font-mono opacity-80 truncate">
                                {event.timeLabel}
                              </span>
                            </div>
                            <div className="text-[11px] font-semibold leading-tight truncate mt-0.5">
                              {event.company}
                            </div>
                          </div>
                          <div className="text-[10px] opacity-80 truncate">
                            {event.personalSlot ?? event.roleTitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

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

      {/* Automated 00:00 IST Daily Digest & T-10m Reminders */}
      {(() => {
        const prefs = getEffectiveNotificationPrefs(student);
        const digest = buildMidnightDigestForStudent(
          student,
          roles,
          pipeline,
          digestDateKey
        );
        const tenMinQueue = buildTenMinuteRemindersForStudent(
          student,
          roles,
          pipeline,
          digestDateKey
        );
        const myLogs = dispatchLogs
          .filter((l) => l.studentId === student.id)
          .slice(0, 5);

        const simulateMidnightSend = () => {
          if (digest.status !== 'scheduled' || !onDispatchNotifications) return;
          onDispatchNotifications([
            {
              id: `log-mid-${student.id}-${Date.now()}`,
              studentId: student.id,
              studentName: student.name,
              phone: digest.phone,
              channel: digest.channel,
              kind: 'midnight_digest',
              scheduledDateKey: digestDateKey,
              triggerTimeLabel: '00:00 IST',
              messageBody: digest.messageBody,
              status: 'simulated',
              dispatchedAtIso: new Date().toISOString(),
            },
          ]);
          setDispatchToast(
            `Simulated 00:00 ${digest.channel.toUpperCase()} digest to ${digest.phone}`
          );
          setTimeout(() => setDispatchToast(null), 3000);
        };

        const simulateTenMinReminder = (remId: string) => {
          const rem = tenMinQueue.find((r) => r.id === remId);
          if (!rem || !onDispatchNotifications) return;
          onDispatchNotifications([
            {
              id: `log-t10-${rem.id}-${Date.now()}`,
              studentId: student.id,
              studentName: student.name,
              phone: rem.phone,
              channel: rem.channel,
              kind: 'ten_min_reminder',
              scheduledDateKey: rem.dateKey,
              triggerTimeLabel: rem.triggerTimeLabel,
              eventId: rem.event.id,
              messageBody: rem.messageBody,
              status: 'simulated',
              dispatchedAtIso: new Date().toISOString(),
            },
          ]);
          setDispatchToast(
            `Simulated T-10m alert (${rem.triggerTime24}) to ${rem.phone}`
          );
          setTimeout(() => setDispatchToast(null), 3000);
        };

        return (
          <section className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3">
              <div className="flex items-center gap-2.5">
                <BellRing className="w-4 h-4 text-zinc-700" />
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900">
                    Mobile &amp; WhatsApp Schedule Alerts · 00:00 IST Digest + T-10 Min Reminders
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Sending via{' '}
                    <span className="font-semibold text-zinc-800 uppercase">
                      {prefs.channel}
                    </span>{' '}
                    to <span className="font-mono text-zinc-800">{student.phone}</span> ·{' '}
                    {prefs.enabled ? 'Active' : 'Paused'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={digestDateKey}
                  onChange={(e) => setDigestDateKey(e.target.value)}
                  className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-800"
                >
                  <option value="2026-11-26">Nov 26, 2026 (Today)</option>
                  <option value="2026-11-27">Nov 27, 2026</option>
                  <option value="2026-11-28">Nov 28, 2026</option>
                  <option value="2026-11-29">Nov 29, 2026</option>
                  <option value="2026-11-30">Nov 30, 2026</option>
                  <option value="2026-12-01">Dec 1, 2026 (Day 1)</option>
                  <option value="2026-12-02">Dec 2, 2026 (Day 2)</option>
                  <option value="2026-12-03">Dec 3, 2026 (Day 3)</option>
                </select>
                {onOpenAlertSettings && (
                  <button
                    type="button"
                    onClick={onOpenAlertSettings}
                    className="rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700"
                  >
                    Configure in Contact Details
                  </button>
                )}
              </div>
            </div>

            {dispatchToast && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                {dispatchToast}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* 00:00 Midnight Daily Digest */}
              <div className="lg:col-span-6 rounded-xl border border-zinc-200 bg-zinc-50/50 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-zinc-900">
                      00:00 IST Daily Calendar Digest
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      Auto-triggered at midnight 00:00 · excludes resume deadlines
                    </div>
                  </div>
                  {onDispatchNotifications && digest.status === 'scheduled' && (
                    <button
                      type="button"
                      onClick={simulateMidnightSend}
                      className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-medium px-2.5 py-1.5 transition"
                    >
                      <Send className="w-3 h-3" />
                      Test 00:00 Send
                    </button>
                  )}
                </div>

                {digest.status === 'scheduled' ? (
                  <pre className="whitespace-pre-wrap font-sans text-xs text-zinc-800 rounded-lg border border-zinc-200 bg-white p-3 leading-relaxed">
                    {digest.messageBody}
                  </pre>
                ) : (
                  <div className="rounded-lg border border-dashed border-zinc-200 bg-white p-4 text-xs text-zinc-500">
                    {digest.skipReason === 'placed_one_offer'
                      ? 'Skipped automatically: student already placed under One-Offer Policy.'
                      : digest.skipReason === 'opted_out'
                        ? 'Daily midnight digest is paused in Contact Details.'
                        : 'No scheduled PPT, Test, GD, or Interview events on this date (resume deadlines excluded).'}
                  </div>
                )}
              </div>

              {/* T-10m Event Reminder Queue */}
              <div className="lg:col-span-6 rounded-xl border border-zinc-200 bg-zinc-50/50 p-4 space-y-3">
                <div>
                  <div className="text-xs font-semibold text-zinc-900">
                    Individual Reminders · 10 Minutes Before Event ({tenMinQueue.length})
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Sent individually to {student.phone} exactly 10 mins prior to start
                  </div>
                </div>

                {tenMinQueue.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-zinc-200 bg-white p-4 text-xs text-zinc-500">
                    No T-10 min reminders scheduled for this date.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {tenMinQueue.map((rem) => (
                      <div
                        key={rem.id}
                        className="rounded-lg border border-zinc-200 bg-white p-3 text-xs flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-zinc-900 text-white">
                              Fires {rem.triggerTimeLabel}
                            </span>
                            <span className="font-semibold text-zinc-900">
                              {rem.event.typeLabel} · {rem.event.company}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-600">
                            Starts {rem.event.timeLabel} · {rem.event.venueOrMode ?? rem.event.roleTitle}
                          </div>
                        </div>

                        {onDispatchNotifications && (
                          <button
                            type="button"
                            onClick={() => simulateTenMinReminder(rem.id)}
                            className="shrink-0 inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 px-2 py-1 text-[11px] font-medium text-zinc-700"
                          >
                            <Smartphone className="w-3 h-3" />
                            Test Alert
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {myLogs.length > 0 && (
                  <div className="pt-2 border-t border-zinc-200/80 space-y-1.5">
                    <div className="text-[11px] font-semibold text-zinc-600">
                      Recent Dispatches ({myLogs.length})
                    </div>
                    {myLogs.map((log) => (
                      <div
                        key={log.id}
                        className="text-[11px] text-zinc-600 bg-white border border-zinc-200 rounded-md px-2.5 py-1.5 flex items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          [{log.channel.toUpperCase()}] {log.kind === 'midnight_digest' ? '00:00 Digest' : `T-10m (${log.triggerTimeLabel})`}
                        </span>
                        <span className="text-[10px] font-mono text-emerald-700 uppercase shrink-0">
                          {log.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })()}
    </div>
  );
};

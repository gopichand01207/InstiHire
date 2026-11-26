import { evaluateEligibility } from './eligibility';
import {
  CompanyRole,
  PipelineEntry,
  StudentProfile,
} from '../types/placement';

export type CalendarEventType = 'ppt' | 'test' | 'gd' | 'interview';
export type CalendarScope = 'my' | 'full';

export interface CalendarEvent {
  id: string;
  roleId: string;
  company: string;
  roleTitle: string;
  type: CalendarEventType;
  typeLabel: string;
  title: string;
  dateKey: string; // YYYY-MM-DD, e.g. '2026-11-26'
  dateLabel: string; // e.g. 'Nov 26, 2026'
  timeLabel: string;
  startHour: number; // 0..23.75 in 24-hr clock
  durationHours: number;
  venueOrMode?: string;
  personalSlot?: string;
  isApplied: boolean;
  isShortlisted: boolean;
  isEligible: boolean;
}

export interface PositionedDayEvent {
  event: CalendarEvent;
  laneIndex: number;
  laneCount: number;
}

export interface WeekDayColumn {
  dateKey: string;
  dayShort: string;
  dayNum: number;
  monthShort: string;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

const MONTH_DISPLAY: Record<string, string> = {
  '01': 'Jan',
  '02': 'Feb',
  '03': 'Mar',
  '04': 'Apr',
  '05': 'May',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Aug',
  '09': 'Sep',
  '10': 'Oct',
  '11': 'Nov',
  '12': 'Dec',
};

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatDateLabel(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  const mon = MONTH_DISPLAY[month] ?? month;
  return `${mon} ${Number(day)}, ${year}`;
}

export function getWeekDays(weekStartIso: string): WeekDayColumn[] {
  const [y, m, d] = weekStartIso.split('-').map(Number);
  const cols: WeekDayColumn[] = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    cols.push({
      dateKey: `${yy}-${mm}-${dd}`,
      dayShort: WEEKDAY_SHORT[dt.getUTCDay()],
      dayNum: dt.getUTCDate(),
      monthShort: MONTH_DISPLAY[mm] ?? mm,
    });
  }
  return cols;
}

export function parseTimeTo24Hour(timeStr: string): number {
  const match = timeStr.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
  if (!match) return 9;
  let hours = Number(match[1]);
  const mins = Number(match[2] ?? '0');
  const meridiem = match[3].toUpperCase();
  if (meridiem === 'PM' && hours !== 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours + mins / 60;
}

export function format24HourAxis(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

/**
 * Extracts YYYY-MM-DD from human-readable schedule strings like
 * "Dec 1 · Day 1", "Tonight, 10 PM", "Nov 26, 2026 - 10:00 AM", etc.
 */
function parseScheduleDateKey(raw: string | undefined, fallbackDateKey: string): string {
  if (!raw) return fallbackDateKey;
  const lower = raw.toLowerCase();

  const explicit = raw.match(
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2})(?:,?\s*(\d{4}))?/i
  );
  if (explicit) {
    const mon = MONTH_MAP[explicit[1].toLowerCase()];
    const day = explicit[2].padStart(2, '0');
    const year = explicit[3] ?? '2026';
    return `${year}-${mon}-${day}`;
  }

  const iso = raw.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  if (lower.includes('today') || lower.includes('tonight')) return '2026-11-26';
  if (lower.includes('tomorrow')) return '2026-11-27';
  if (lower.includes('day 1')) return '2026-12-01';
  if (lower.includes('day 2')) return '2026-12-02';
  if (lower.includes('day 3')) return '2026-12-03';

  return fallbackDateKey;
}

function extractTimeLabel(raw: string, fallbackTime: string): string {
  const match = raw.match(/\b\d{1,2}(?::\d{2})?\s*(?:AM|PM)\b/i);
  return match ? match[0].toUpperCase() : fallbackTime;
}

const DEFAULT_TEST_DATES: Record<
  string,
  { dateKey: string; timeLabel: string; durationHours: number; venueOrMode: string }
> = {
  'groww-apm': {
    dateKey: '2026-11-27',
    timeLabel: '8:00 PM',
    durationHours: 1.5,
    venueOrMode: 'Online Case Deck Submission',
  },
  'mercedes-rd': {
    dateKey: '2026-11-28',
    timeLabel: '11:00 AM',
    durationHours: 1.5,
    venueOrMode: '75-min Core EV Online Test',
  },
  'bain-analyst': {
    dateKey: '2026-11-28',
    timeLabel: '5:00 PM',
    durationHours: 1.5,
    venueOrMode: 'Buddy Case Prep Workshop',
  },
  'fischer-jordan-sde': {
    dateKey: '2026-11-28',
    timeLabel: '2:00 PM',
    durationHours: 1.5,
    venueOrMode: 'Shortlist Screening · Online',
  },
  'goldman-quant': {
    dateKey: '2026-11-28',
    timeLabel: '8:00 PM',
    durationHours: 2,
    venueOrMode: 'HackerRank Quant Assessment',
  },
  'ather-ev': {
    dateKey: '2026-11-30',
    timeLabel: '4:00 PM',
    durationHours: 1.5,
    venueOrMode: 'CAD & Vehicle Systems Test',
  },
  'razorpay-apm': {
    dateKey: '2026-11-29',
    timeLabel: '5:00 PM',
    durationHours: 1.5,
    venueOrMode: '2-Slide UPI Teardown',
  },
};

const DEFAULT_PPT_DATES: Record<string, { dateKey: string; venue: string }> = {
  'groww-apm': { dateKey: '2026-11-26', venue: 'IC&SR Main Auditorium' },
  'bain-analyst': { dateKey: '2026-11-27', venue: 'Central Lecture Theatre (CLT)' },
  'ather-ev': { dateKey: '2026-11-29', venue: 'Central Lecture Theatre (CLT)' },
};

const DEFAULT_GD_DATES: Record<
  string,
  { dateKey: string; timeLabel: string; venue: string }
> = {
  'mercedes-rd': { dateKey: '2026-11-30', timeLabel: '2:00 PM', venue: 'CRC Seminar Hall 1' },
  'bain-analyst': { dateKey: '2026-11-30', timeLabel: '10:30 AM', venue: 'IC&SR Hall · Panel 2' },
  'slb-field': { dateKey: '2026-11-30', timeLabel: '6:00 PM', venue: 'T&P GD Room 3' },
  'razorpay-apm': { dateKey: '2026-11-30', timeLabel: '12:00 PM', venue: 'Online Breakouts' },
};

const DEFAULT_INTERVIEW_TIMES: Record<string, string> = {
  'groww-apm': '9:00 AM',
  'flipkart-sde': '10:30 AM',
  'bain-analyst': '12:00 PM',
  'goldman-quant': '2:00 PM',
  'ti-analog': '4:00 PM',
  'mercedes-rd': '9:30 AM',
  'slb-field': '11:30 AM',
  'razorpay-apm': '2:30 PM',
  'fischer-jordan-sde': '10:00 AM',
  'ather-ev': '3:00 PM',
};

/**
 * Builds placement calendar events for the given student and scope ('my' | 'full').
 * Explicitly EXCLUDES resume submission deadlines per placement calendar specification.
 */
export function buildCalendarEvents(
  student: StudentProfile,
  roles: CompanyRole[],
  pipeline: PipelineEntry[],
  scope: CalendarScope
): CalendarEvent[] {
  const events: CalendarEvent[] = [];

  for (const role of roles) {
    const eligibility = evaluateEligibility(student, role);
    const entry = pipeline.find(
      (p) => p.roleId === role.id && p.studentId === student.id
    );
    const isActivePipeline = Boolean(entry && entry.stage !== 'removed_one_offer');
    const isShortlisted = Boolean(
      entry && ['shortlisted', 'gd_scheduled', 'placed'].includes(entry.stage)
    );

    if (scope === 'my' && !isActivePipeline) {
      continue;
    }

    // 1. PPT Events (strictly excludes Resume Deadlines)
    if (
      role.pptSchedule &&
      role.pptSchedule !== '-' &&
      role.pptSchedule.toLowerCase() !== 'no' &&
      role.pptSchedule.toLowerCase() !== 'completed'
    ) {
      const defaults = DEFAULT_PPT_DATES[role.id];
      const dateKey = parseScheduleDateKey(
        role.pptSchedule,
        defaults?.dateKey ?? '2026-11-27'
      );
      const timeLabel = extractTimeLabel(role.pptSchedule, '5:00 PM');
      events.push({
        id: `cal-ppt-${role.id}`,
        roleId: role.id,
        company: role.company,
        roleTitle: role.roleTitle,
        type: 'ppt',
        typeLabel: 'PPT',
        title: `${role.company} Pre-Placement Talk`,
        dateKey,
        dateLabel: formatDateLabel(dateKey),
        timeLabel,
        startHour: parseTimeTo24Hour(timeLabel),
        durationHours: 1,
        venueOrMode: defaults?.venue ?? role.pptSchedule,
        isApplied: isActivePipeline,
        isShortlisted,
        isEligible: eligibility.eligible,
      });
    }

    // 2. Test / Assessment Events
    if (
      role.testSchedule &&
      role.testSchedule !== '-' &&
      role.testSchedule.toLowerCase() !== 'no' &&
      role.testSchedule.toLowerCase() !== 'completed'
    ) {
      const defaults = DEFAULT_TEST_DATES[role.id];
      const dateKey = parseScheduleDateKey(
        role.testSchedule,
        defaults?.dateKey ?? '2026-11-28'
      );
      const timeLabel = extractTimeLabel(
        role.testSchedule,
        defaults?.timeLabel ?? '6:00 PM'
      );
      events.push({
        id: `cal-test-${role.id}`,
        roleId: role.id,
        company: role.company,
        roleTitle: role.roleTitle,
        type: 'test',
        typeLabel: 'Test',
        title: `${role.company} — ${role.testSchedule}`,
        dateKey,
        dateLabel: formatDateLabel(dateKey),
        timeLabel,
        startHour: parseTimeTo24Hour(timeLabel),
        durationHours: defaults?.durationHours ?? 1.5,
        venueOrMode:
          defaults?.venueOrMode ??
          role.jobDetails?.testRequirements ??
          role.profileInstructions,
        isApplied: isActivePipeline,
        isShortlisted,
        isEligible: eligibility.eligible,
      });
    }

    // 3. Group Discussion Events
    const hasGd =
      (role.gdSchedule &&
        role.gdSchedule !== '-' &&
        role.gdSchedule.toLowerCase() !== 'no') ||
      Boolean(role.jobDetails?.groupDiscussion);
    if (hasGd) {
      const defaults = DEFAULT_GD_DATES[role.id];
      const dateKey = parseScheduleDateKey(
        role.gdSchedule,
        defaults?.dateKey ?? '2026-11-30'
      );
      const timeLabel = extractTimeLabel(
        role.gdSchedule ?? '',
        defaults?.timeLabel ?? '2:00 PM'
      );
      events.push({
        id: `cal-gd-${role.id}`,
        roleId: role.id,
        company: role.company,
        roleTitle: role.roleTitle,
        type: 'gd',
        typeLabel: 'GD',
        title: `${role.company} Group Discussion`,
        dateKey,
        dateLabel: formatDateLabel(dateKey),
        timeLabel,
        startHour: parseTimeTo24Hour(timeLabel),
        durationHours: 1,
        venueOrMode: defaults?.venue ?? (role.gdSchedule || 'GD Panel'),
        personalSlot: entry?.stage === 'gd_scheduled' ? entry.slotLabel : undefined,
        isApplied: isActivePipeline,
        isShortlisted,
        isEligible: eligibility.eligible,
      });
    }

    // 4. Interview Events
    if (role.interviewSchedule && role.interviewSchedule !== '-') {
      const dateKey = parseScheduleDateKey(role.interviewSchedule, '2026-12-01');
      const timeLabel =
        entry?.slotLabel
          ? extractTimeLabel(
              entry.slotLabel,
              DEFAULT_INTERVIEW_TIMES[role.id] ?? '9:00 AM'
            )
          : DEFAULT_INTERVIEW_TIMES[role.id] ?? '9:00 AM';
      events.push({
        id: `cal-int-${role.id}`,
        roleId: role.id,
        company: role.company,
        roleTitle: role.roleTitle,
        type: 'interview',
        typeLabel: 'Interview',
        title: `${role.company} Interviews`,
        dateKey,
        dateLabel: formatDateLabel(dateKey),
        timeLabel,
        startHour: parseTimeTo24Hour(timeLabel),
        durationHours: 1.5,
        venueOrMode: role.jobDetails?.interviewMode ?? role.interviewSchedule,
        personalSlot:
          entry && entry.stage !== 'gd_scheduled' ? entry.slotLabel : undefined,
        isApplied: isActivePipeline,
        isShortlisted,
        isEligible: eligibility.eligible,
      });
    }
  }

  return events.sort((a, b) => {
    if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
    if (a.startHour !== b.startHour) return a.startHour - b.startHour;
    return a.company.localeCompare(b.company);
  });
}

/**
 * Assigns non-overlapping side-by-side lanes for events sharing overlapping time windows on the same day.
 */
export function layoutDayEventsFor24HrGrid(events: CalendarEvent[]): PositionedDayEvent[] {
  const sorted = [...events].sort((a, b) => {
    if (a.startHour !== b.startHour) return a.startHour - b.startHour;
    return a.company.localeCompare(b.company);
  });

  const laneEnds: number[] = [];
  const temp: Array<{ event: CalendarEvent; laneIndex: number; endHour: number }> = [];

  for (const ev of sorted) {
    const endHour = ev.startHour + ev.durationHours;
    let placedLane = laneEnds.findIndex((end) => end <= ev.startHour + 0.05);
    if (placedLane === -1) {
      placedLane = laneEnds.length;
      laneEnds.push(endHour);
    } else {
      laneEnds[placedLane] = endHour;
    }
    temp.push({ event: ev, laneIndex: placedLane, endHour });
  }

  return temp.map((item) => {
    const overlapping = temp.filter(
      (other) =>
        other.event.startHour < item.endHour - 0.05 &&
        other.endHour > item.event.startHour + 0.05
    );
    const maxLane = overlapping.reduce((m, o) => Math.max(m, o.laneIndex), item.laneIndex);
    return {
      event: item.event,
      laneIndex: item.laneIndex,
      laneCount: maxLane + 1,
    };
  });
}

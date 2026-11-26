import { buildCalendarEvents, CalendarEvent } from './calendar';
import {
  CompanyRole,
  NotificationChannel,
  PipelineEntry,
  StudentNotificationPrefs,
  StudentProfile,
} from '../types/placement';

export const DEFAULT_NOTIFICATION_PREFS: StudentNotificationPrefs = {
  enabled: true,
  channel: 'whatsapp',
  dailyDigestAtMidnight: true,
  eventReminder10mBefore: true,
};

export function getEffectiveNotificationPrefs(
  student: StudentProfile
): StudentNotificationPrefs {
  return {
    ...DEFAULT_NOTIFICATION_PREFS,
    ...(student.notificationPrefs ?? {}),
  };
}

export function formatHourToTimeLabels(hourFloat: number): {
  label24: string;
  label12: string;
} {
  const totalMinutes = Math.max(0, Math.round(hourFloat * 60)) % (24 * 60);
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  const label24 = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;

  const suffix = hh >= 12 ? 'PM' : 'AM';
  const hh12 = hh % 12 === 0 ? 12 : hh % 12;
  const label12 = `${hh12}:${String(mm).padStart(2, '0')} ${suffix}`;

  return { label24, label12 };
}

export interface MidnightDigestItem {
  status: 'scheduled' | 'skipped';
  skipReason?: 'placed_one_offer' | 'opted_out' | 'no_events';
  studentId: string;
  studentName: string;
  rollNumber: string;
  phone: string;
  channel: NotificationChannel;
  dateKey: string;
  triggerTime24: '00:00';
  triggerTimeLabel: '00:00 IST (Midnight)';
  events: CalendarEvent[];
  messageBody: string;
}

export interface TenMinuteReminderItem {
  id: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  phone: string;
  channel: NotificationChannel;
  dateKey: string;
  triggerHour: number;
  triggerTime24: string;
  triggerTimeLabel: string;
  event: CalendarEvent;
  messageBody: string;
}

export interface CohortNotificationRunbook {
  dateKey: string;
  midnightDigests: MidnightDigestItem[];
  skippedDigests: MidnightDigestItem[];
  tenMinReminders: TenMinuteReminderItem[];
}

/**
 * Builds the 00:00 IST daily schedule digest for a student for `dateKey` (`YYYY-MM-DD`).
 * Uses My Calendar events (excludes resume deadlines) and stops automatically if placed.
 */
export function buildMidnightDigestForStudent(
  student: StudentProfile,
  roles: CompanyRole[],
  pipeline: PipelineEntry[],
  dateKey: string
): MidnightDigestItem {
  const prefs = getEffectiveNotificationPrefs(student);
  const base = {
    studentId: student.id,
    studentName: student.name,
    rollNumber: student.rollNumber,
    phone: student.phone,
    channel: prefs.channel,
    dateKey,
    triggerTime24: '00:00' as const,
    triggerTimeLabel: '00:00 IST (Midnight)' as const,
  };

  if (student.placedRoleId) {
    return {
      ...base,
      status: 'skipped',
      skipReason: 'placed_one_offer',
      events: [],
      messageBody: '',
    };
  }

  if (!prefs.enabled || !prefs.dailyDigestAtMidnight) {
    return {
      ...base,
      status: 'skipped',
      skipReason: 'opted_out',
      events: [],
      messageBody: '',
    };
  }

  const events = buildCalendarEvents(student, roles, pipeline, 'my').filter(
    (ev) => ev.dateKey === dateKey
  );

  if (events.length === 0) {
    return {
      ...base,
      status: 'skipped',
      skipReason: 'no_events',
      events: [],
      messageBody: '',
    };
  }

  const firstName = student.name.split(' ')[0] || student.name;
  const dateLabel = events[0].dateLabel;
  const lines = events.map((ev, idx) => {
    const slotNote = ev.personalSlot ? ` | Slot: ${ev.personalSlot}` : '';
    const venue = ev.venueOrMode ? ` | ${ev.venueOrMode}` : '';
    return `${idx + 1}) ${ev.timeLabel} — [${ev.typeLabel}] ${ev.company} (${ev.roleTitle})${venue}${slotNote}`;
  });

  const messageBody = [
    `SyncPlacement · Daily Schedule (${dateLabel}) [Sent 00:00 IST]`,
    `Hi ${firstName} (${student.rollNumber}), your placement calendar events today:`,
    ...lines,
    `You'll also receive an individual reminder 10 mins before each event.`,
  ].join('\n');

  return {
    ...base,
    status: 'scheduled',
    events,
    messageBody,
  };
}

/**
 * Builds individual T-10 minute reminder notifications for each calendar event of a student.
 * Triggered 10 minutes before `event.startHour` (e.g., 18:30 event -> 18:20 trigger).
 */
export function buildTenMinuteRemindersForStudent(
  student: StudentProfile,
  roles: CompanyRole[],
  pipeline: PipelineEntry[],
  dateKey?: string
): TenMinuteReminderItem[] {
  const prefs = getEffectiveNotificationPrefs(student);
  if (student.placedRoleId || !prefs.enabled || !prefs.eventReminder10mBefore) {
    return [];
  }

  const events = buildCalendarEvents(student, roles, pipeline, 'my').filter(
    (ev) => !dateKey || ev.dateKey === dateKey
  );

  const firstName = student.name.split(' ')[0] || student.name;

  return events
    .map((ev) => {
      const triggerHour = Math.max(0, ev.startHour - 10 / 60);
      const { label24, label12 } = formatHourToTimeLabels(triggerHour);
      const venueLine = ev.venueOrMode ? `\nVenue/Mode: ${ev.venueOrMode}` : '';
      const slotLine = ev.personalSlot ? `\nYour Slot: ${ev.personalSlot}` : '';

      const messageBody =
        `Reminder (Starts in 10 mins) · ${ev.typeLabel}\n` +
        `Hi ${firstName}, ${ev.company} (${ev.roleTitle}) begins at ${ev.timeLabel} today (${ev.dateLabel}).` +
        venueLine +
        slotLine;

      return {
        id: `rem10-${student.id}-${ev.id}`,
        studentId: student.id,
        studentName: student.name,
        rollNumber: student.rollNumber,
        phone: student.phone,
        channel: prefs.channel,
        dateKey: ev.dateKey,
        triggerHour,
        triggerTime24: label24,
        triggerTimeLabel: `${label12} (${label24})`,
        event: ev,
        messageBody,
      };
    })
    .sort((a, b) => {
      if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
      return a.triggerHour - b.triggerHour;
    });
}

/**
 * Computes the complete cohort notification dispatch batch for a given date:
 * 1) Midnight 00:00 IST batch to all active students with events that day
 * 2) Every individual T-10m reminder scheduled throughout the day
 */
export function buildCohortNotificationRunbook(
  students: StudentProfile[],
  roles: CompanyRole[],
  pipeline: PipelineEntry[],
  dateKey: string
): CohortNotificationRunbook {
  const midnightDigests: MidnightDigestItem[] = [];
  const skippedDigests: MidnightDigestItem[] = [];
  const tenMinReminders: TenMinuteReminderItem[] = [];

  for (const student of students) {
    const digest = buildMidnightDigestForStudent(student, roles, pipeline, dateKey);
    if (digest.status === 'scheduled') {
      midnightDigests.push(digest);
    } else {
      skippedDigests.push(digest);
    }
    tenMinReminders.push(
      ...buildTenMinuteRemindersForStudent(student, roles, pipeline, dateKey)
    );
  }

  tenMinReminders.sort((a, b) => a.triggerHour - b.triggerHour);

  return {
    dateKey,
    midnightDigests,
    skippedDigests,
    tenMinReminders,
  };
}

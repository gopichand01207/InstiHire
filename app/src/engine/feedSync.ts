import {
  CompanyRole,
  EmailMessage,
  PlacementUpdate,
  StudentProfile,
} from '../types/placement';
import { evaluateEligibility, EligibilityResult } from './eligibility';

export interface EnrichedUpdate {
  update: PlacementUpdate;
  role: CompanyRole;
  eligibility: EligibilityResult;
  isCompleted: boolean;
  isUrgent: boolean;
}

export interface PartitionedFeed {
  actionRequired: EnrichedUpdate[];
  passiveInfo: EnrichedUpdate[];
  hiddenIneligible: EnrichedUpdate[];
  condensedWhatsAppCount: number;
}

export interface IdentityAlertSummary {
  totalEmails: number;
  smailCount: number;
  gmailCount: number;
  mismatchedOrSpam: EmailMessage[];
}

/**
 * Separates raw placement traffic into:
 * 1) Eligible actionable tasks sorted by earliest deadline
 * 2) Eligible passive announcements (PPTs, venue notes, general FYI)
 * 3) Hidden ineligible updates (with explicit reasons for auditability)
 */
export function buildStudentFeed(
  student: StudentProfile,
  roles: CompanyRole[],
  updates: PlacementUpdate[],
  nowIso: string = '2026-11-26T09:00:00+05:30'
): PartitionedFeed {
  const roleMap = new Map(roles.map((r) => [r.id, r]));
  const nowMs = Date.parse(nowIso);
  const twentyFourHoursMs = 24 * 60 * 60 * 1000;

  const actionRequired: EnrichedUpdate[] = [];
  const passiveInfo: EnrichedUpdate[] = [];
  const hiddenIneligible: EnrichedUpdate[] = [];
  let condensedWhatsAppCount = 0;

  for (const update of updates) {
    const role = roleMap.get(update.roleId);
    if (!role) continue;

    condensedWhatsAppCount += update.rawWhatsAppNoiseCount ?? 0;

    const eligibility = evaluateEligibility(student, role);
    const isCompleted = update.completedByStudentIds.includes(student.id);
    const deadlineMs = update.deadlineIso ? Date.parse(update.deadlineIso) : NaN;
    const isUrgent =
      update.kind === 'action' &&
      !isCompleted &&
      !Number.isNaN(deadlineMs) &&
      deadlineMs - nowMs <= twentyFourHoursMs;

    const enriched: EnrichedUpdate = {
      update,
      role,
      eligibility,
      isCompleted,
      isUrgent,
    };

    if (!eligibility.eligible) {
      hiddenIneligible.push(enriched);
      continue;
    }

    if (update.kind === 'action') {
      actionRequired.push(enriched);
    } else {
      passiveInfo.push(enriched);
    }
  }

  // Sort actions: incomplete first, then earliest deadline, then newest received
  actionRequired.sort((a, b) => {
    if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
    const aDue = a.update.deadlineIso ? Date.parse(a.update.deadlineIso) : Infinity;
    const bDue = b.update.deadlineIso ? Date.parse(b.update.deadlineIso) : Infinity;
    if (aDue !== bDue) return aDue - bDue;
    return Date.parse(b.update.receivedAtIso) - Date.parse(a.update.receivedAtIso);
  });

  // Sort passive info newest first
  passiveInfo.sort(
    (a, b) => Date.parse(b.update.receivedAtIso) - Date.parse(a.update.receivedAtIso)
  );

  return {
    actionRequired,
    passiveInfo,
    hiddenIneligible,
    condensedWhatsAppCount,
  };
}

/**
 * Summarizes the student's dual-email (smail + gmail) inbox and flags any
 * external test links or shortlists that arrived in the unexpected inbox or Spam.
 */
export function summarizeCrossIdentityInbox(
  emails: EmailMessage[],
  studentId: string
): IdentityAlertSummary {
  const mine = emails.filter((e) => e.studentId === studentId);
  const smailCount = mine.filter((e) => e.account === 'smail').length;
  const gmailCount = mine.filter((e) => e.account === 'gmail').length;
  const mismatchedOrSpam = mine.filter(
    (e) => e.inSpamFolder || e.account !== e.expectedAccount
  );

  return {
    totalEmails: mine.length,
    smailCount,
    gmailCount,
    mismatchedOrSpam,
  };
}

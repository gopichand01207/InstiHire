import { CompanyRole } from '../types/placement';

export type CompanySortField =
  | 'default'
  | 'ctc'
  | 'yearly_base'
  | 'profile_category'
  | 'resume_deadline'
  | 'credits'
  | 'cgpa'
  | 'company';

export type SortDirection = 'asc' | 'desc';

/**
 * Extracts the primary numeric LPA figure from strings like "₹32.8 LPA (Ph.D: ₹42.1 LPA)"
 * or "₹18.0 LPA Base + Stock".
 */
export function parseLpaValue(label: string): number {
  const match = label.match(/(\d+(?:\.\d+)?)/);
  return match ? parseFloat(match[1]) : 0;
}

/**
 * Formats a concise yearly base label (e.g., "₹18.0 LPA") from ctcFixed.
 */
export function formatYearlyBase(ctcFixed: string): string {
  const val = parseLpaValue(ctcFixed);
  return val > 0 ? `₹${val.toFixed(1)} LPA` : ctcFixed;
}

/**
 * Converts relative/date resume deadline labels into a sortable numeric timestamp.
 */
export function resumeDeadlineRank(label?: string): number {
  if (!label) return Number.MAX_SAFE_INTEGER - 1;
  const normalized = label.trim().toLowerCase();
  if (normalized === 'closed') return Number.MAX_SAFE_INTEGER;
  if (normalized === 'tbd') return Number.MAX_SAFE_INTEGER - 1;

  const timeMatch = normalized.match(/(\d{1,2}):(\d{2})\s*(am|pm)/);
  let minutesOfDay = 23 * 60 + 59;
  if (timeMatch) {
    let hour = parseInt(timeMatch[1], 10);
    const min = parseInt(timeMatch[2], 10);
    const ampm = timeMatch[3];
    if (ampm === 'pm' && hour < 12) hour += 12;
    if (ampm === 'am' && hour === 12) hour = 0;
    minutesOfDay = hour * 60 + min;
  }

  let dayOffset = 20;
  if (normalized.includes('today') || normalized.includes('tonight')) {
    dayOffset = 0;
  } else if (normalized.includes('tomorrow')) {
    dayOffset = 1;
  } else {
    const novMatch = normalized.match(/nov\s*(\d{1,2})/);
    const decMatch = normalized.match(/dec\s*(\d{1,2})/);
    if (novMatch) {
      // Base reference day is Nov 26 (30 days in Nov)
      dayOffset = Math.max(0, parseInt(novMatch[1], 10) - 26);
    } else if (decMatch) {
      dayOffset = 4 + parseInt(decMatch[1], 10);
    }
  }

  return dayOffset * 24 * 60 + minutesOfDay;
}

export function filterByCtcRange<T extends { role: CompanyRole }>(
  items: T[],
  minCtcLpa: number,
  maxCtcLpa: number
): T[] {
  return items.filter(({ role }) => {
    const val = parseLpaValue(role.ctcTotal);
    return val >= minCtcLpa && val <= maxCtcLpa;
  });
}

export function sortCompanyItems<T extends { role: CompanyRole }>(
  items: T[],
  field: CompanySortField,
  direction: SortDirection
): T[] {
  if (field === 'default') return items;

  const mult = direction === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    let cmp = 0;
    switch (field) {
      case 'ctc':
        cmp = parseLpaValue(a.role.ctcTotal) - parseLpaValue(b.role.ctcTotal);
        break;
      case 'yearly_base':
        cmp = parseLpaValue(a.role.ctcFixed) - parseLpaValue(b.role.ctcFixed);
        break;
      case 'profile_category':
        cmp = (a.role.profileCategory ?? '').localeCompare(
          b.role.profileCategory ?? ''
        );
        break;
      case 'resume_deadline':
        cmp =
          resumeDeadlineRank(a.role.resumeDeadline) -
          resumeDeadlineRank(b.role.resumeDeadline);
        break;
      case 'credits':
        cmp = (a.role.creditCost ?? 4) - (b.role.creditCost ?? 4);
        break;
      case 'cgpa':
        cmp = a.role.minCgpa - b.role.minCgpa;
        break;
      case 'company':
        cmp = a.role.company.localeCompare(b.role.company);
        break;
    }
    return cmp * mult;
  });
}

import {
  DiscussionGroup,
  PipelineEntry,
  SelectionRound,
} from '../types/placement';

export const DISCUSSION_GROUPS: DiscussionGroup[] = [
  'general',
  'test_sl',
  'gd_sl',
  'interview_sl',
];

export function getDiscussionGroupLabel(group: DiscussionGroup): string {
  switch (group) {
    case 'general':
      return 'General';
    case 'test_sl':
      return 'Test SL';
    case 'gd_sl':
      return 'GD SL';
    case 'interview_sl':
      return 'Interview SL';
  }
}

/**
 * Resolves which selection rounds (Test SL, GD SL, Interview SL) a student
 * has received for a given company pipeline entry.
 */
export function getUnlockedSelectionRounds(entry?: PipelineEntry): SelectionRound[] {
  if (!entry) return [];
  if (entry.stage === 'removed_one_offer') return [];

  if (entry.selectionRounds && entry.selectionRounds.length > 0) {
    return entry.selectionRounds;
  }

  switch (entry.stage) {
    case 'gd_scheduled':
      return ['test_sl', 'gd_sl'];
    case 'shortlisted':
      return ['test_sl', 'interview_sl'];
    case 'placed':
      return ['test_sl', 'gd_sl', 'interview_sl'];
    default:
      return [];
  }
}

/**
 * Returns true when a student has received at least one active shortlist/selection
 * (Test SL, GD SL, Interview SL, or Placed) for that company.
 */
export function hasCompanySelection(entry?: PipelineEntry): boolean {
  return getUnlockedSelectionRounds(entry).length > 0;
}

/**
 * Access guard for company discussion groups:
 * - PoCs, Admins, and Company recruiters can access all groups.
 * - Students always have access to 'general', and can access 'test_sl', 'gd_sl',
 *   or 'interview_sl' only if they received that particular selection.
 */
export function canAccessDiscussionGroup(
  group: DiscussionGroup,
  viewerRole: 'student' | 'poc' | 'admin' | 'company',
  entry?: PipelineEntry
): boolean {
  if (viewerRole !== 'student') return true;
  if (group === 'general') return true;
  const unlocked = getUnlockedSelectionRounds(entry);
  return unlocked.includes(group);
}

export function formatSelectionSummary(entry?: PipelineEntry): string | null {
  const rounds = getUnlockedSelectionRounds(entry);
  if (rounds.length === 0) return null;
  return rounds.map((r) => getDiscussionGroupLabel(r)).join(' · ');
}

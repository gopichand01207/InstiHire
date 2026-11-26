import { CompanyRole, StudentProfile } from '../types/placement';

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
}

/**
 * Evaluates whether a student meets a company role's branch, degree, CGPA,
 * and One-Student-One-Offer rules, always returning human-readable reasons
 * so filtered-out updates are never silently hidden without explanation.
 */
export function evaluateEligibility(
  student: StudentProfile,
  role: CompanyRole
): EligibilityResult {
  const reasons: string[] = [];

  if (student.placedRoleId && student.placedRoleId !== role.id) {
    reasons.push(
      `Deregistered under One Student, One Offer (already placed at ${
        student.placedCompanyName ?? 'another company'
      })`
    );
  }

  const branchAllowed =
    role.eligibleBranches.includes('ALL' as never) ||
    (role.eligibleBranches as string[]).includes(student.branch);
  if (!branchAllowed) {
    reasons.push(
      `Branch ${student.branch} not open (open to: ${role.eligibleBranches.join(', ')})`
    );
  }

  if (!role.eligibleDegrees.includes(student.degree)) {
    reasons.push(
      `Degree ${student.degree} not open (open to: ${role.eligibleDegrees.join(', ')})`
    );
  }

  if (student.cgpa < role.minCgpa) {
    reasons.push(
      `CGPA ${student.cgpa.toFixed(2)} is below cutoff ${role.minCgpa.toFixed(2)}`
    );
  }

  return {
    eligible: reasons.length === 0,
    reasons,
  };
}

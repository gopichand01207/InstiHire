import {
  CompanyRole,
  CreditTransaction,
  PipelineEntry,
  PlacementState,
} from '../types/placement';

export const BASE_PLACEMENT_CREDITS = 150;
export const INCENTIVE_POINTS_PER_CREDIT = 10;

export interface ComputedLedgerRow extends CreditTransaction {
  balanceAfter: number;
}

export interface StudentCreditSummary {
  studentId: string;
  baseCredits: number;
  convertedCreditsAdded: number;
  totalCreditsPool: number;
  usedCredits: number;
  remainingCredits: number;
  incentiveEarned: number;
  incentiveConverted: number;
  remainingIncentivePoints: number;
  convertibleCreditsAvailable: number;
  creditRows: ComputedLedgerRow[];
  incentiveRows: ComputedLedgerRow[];
  allRows: ComputedLedgerRow[];
}

export function getRoleCreditCost(role: Pick<CompanyRole, 'creditCost'>): number {
  return role.creditCost ?? 4;
}

export function getRolePptIncentive(
  role: Pick<CompanyRole, 'pptIncentivePoints'>
): number {
  return role.pptIncentivePoints ?? 20;
}

/**
 * Ensures any student has a consistent baseline ledger:
 * - Starts with 150 Placement Credits (CR)
 * - Includes any pre-existing applications that aren't yet logged as DR
 * - Appends all explicit CR/DR credit and incentive transactions in chronological order
 */
export function buildEffectiveStudentTransactions(
  studentId: string,
  roles: CompanyRole[],
  pipeline: PipelineEntry[],
  storedTransactions: CreditTransaction[] = []
): CreditTransaction[] {
  const roleMap = new Map(roles.map((r) => [r.id, r]));
  const studentTxns = storedTransactions.filter((t) => t.studentId === studentId);

  const hasInitialGrant = studentTxns.some(
    (t) =>
      t.ledger === 'credits' &&
      t.direction === 'CR' &&
      t.companyName === 'IITM Placement Cell'
  );

  const result: CreditTransaction[] = [];

  if (!hasInitialGrant) {
    result.push({
      id: `txn-init-${studentId}`,
      studentId,
      ledger: 'credits',
      direction: 'CR',
      amount: BASE_PLACEMENT_CREDITS,
      companyName: 'IITM Placement Cell',
      description: 'Base Placement Quota Allocation (150 Credits)',
      timestampLabel: 'Nov 20, 2026 · 09:00 AM',
      createdAtIso: '2026-11-20T09:00:00+05:30',
    });
  }

  // Reconcile any pre-seeded pipeline applications that predate ledger logging
  const loggedDebitRoleIds = new Set(
    studentTxns
      .filter((t) => t.ledger === 'credits' && t.direction === 'DR' && t.roleId)
      .map((t) => t.roleId as string)
  );

  for (const entry of pipeline) {
    if (entry.studentId !== studentId) continue;
    if (loggedDebitRoleIds.has(entry.roleId)) continue;
    const role = roleMap.get(entry.roleId);
    if (!role) continue;
    const cost = getRoleCreditCost(role);
    result.push({
      id: `txn-seed-app-${studentId}-${role.id}`,
      studentId,
      ledger: 'credits',
      direction: 'DR',
      amount: cost,
      companyName: role.company,
      roleId: role.id,
      description: `Applied to ${role.roleTitle}`,
      timestampLabel: 'Nov 25, 2026 · Portal App',
      createdAtIso: '2026-11-25T10:00:00+05:30',
    });
  }

  result.push(...studentTxns);

  return result.sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
}

export function computeStudentLedgerSummary(
  studentId: string,
  roles: CompanyRole[],
  pipeline: PipelineEntry[],
  storedTransactions: CreditTransaction[] = []
): StudentCreditSummary {
  const effective = buildEffectiveStudentTransactions(
    studentId,
    roles,
    pipeline,
    storedTransactions
  );

  let creditBal = 0;
  let incentiveBal = 0;
  let baseCredits = 0;
  let convertedCreditsAdded = 0;
  let usedCredits = 0;
  let incentiveEarned = 0;
  let incentiveConverted = 0;

  const creditRows: ComputedLedgerRow[] = [];
  const incentiveRows: ComputedLedgerRow[] = [];
  const allRows: ComputedLedgerRow[] = [];

  for (const txn of effective) {
    if (txn.ledger === 'credits') {
      if (txn.direction === 'CR') {
        creditBal += txn.amount;
        if (txn.companyName === 'IITM Placement Cell') {
          baseCredits += txn.amount;
        } else {
          convertedCreditsAdded += txn.amount;
        }
      } else {
        creditBal = Math.max(0, creditBal - txn.amount);
        usedCredits += txn.amount;
      }
      const computed: ComputedLedgerRow = { ...txn, balanceAfter: creditBal };
      creditRows.push(computed);
      allRows.push(computed);
    } else {
      if (txn.direction === 'CR') {
        incentiveBal += txn.amount;
        incentiveEarned += txn.amount;
      } else {
        incentiveBal = Math.max(0, incentiveBal - txn.amount);
        incentiveConverted += txn.amount;
      }
      const computed: ComputedLedgerRow = { ...txn, balanceAfter: incentiveBal };
      incentiveRows.push(computed);
      allRows.push(computed);
    }
  }

  return {
    studentId,
    baseCredits: baseCredits || BASE_PLACEMENT_CREDITS,
    convertedCreditsAdded,
    totalCreditsPool: (baseCredits || BASE_PLACEMENT_CREDITS) + convertedCreditsAdded,
    usedCredits,
    remainingCredits: creditBal,
    incentiveEarned,
    incentiveConverted,
    remainingIncentivePoints: incentiveBal,
    convertibleCreditsAvailable: Math.floor(incentiveBal / INCENTIVE_POINTS_PER_CREDIT),
    // Reverse order for UI display (most recent first)
    creditRows: [...creditRows].reverse(),
    incentiveRows: [...incentiveRows].reverse(),
    allRows: [...allRows].reverse(),
  };
}

/**
 * Applies a student to `roleId` if eligible and `remainingCredits >= roleCreditCost`,
 * recording the DR transaction on the credits ledger.
 */
export function applyToRoleWithCredits(
  state: PlacementState,
  studentId: string,
  roleId: string
): { state: PlacementState; error?: string } {
  const alreadyApplied = state.pipeline.some(
    (p) => p.studentId === studentId && p.roleId === roleId
  );
  if (alreadyApplied) return { state };

  const role = state.roles.find((r) => r.id === roleId);
  if (!role) return { state, error: 'Role not found.' };

  const cost = getRoleCreditCost(role);
  const summary = computeStudentLedgerSummary(
    studentId,
    state.roles,
    state.pipeline,
    state.creditTransactions ?? []
  );

  if (summary.remainingCredits < cost) {
    return {
      state,
      error: `Insufficient credits: ${role.company} requires ${cost} Cr., you have ${summary.remainingCredits} Cr. remaining.`,
    };
  }

  const nowIso = new Date().toISOString();
  const debitTxn: CreditTransaction = {
    id: `txn-app-${studentId}-${role.id}-${Date.now()}`,
    studentId,
    ledger: 'credits',
    direction: 'DR',
    amount: cost,
    companyName: role.company,
    roleId: role.id,
    description: `Applied to ${role.roleTitle}`,
    timestampLabel: 'Just now',
    createdAtIso: nowIso,
  };

  return {
    state: {
      ...state,
      pipeline: [
        ...state.pipeline,
        {
          id: `p-${role.id}-${studentId}-${Date.now()}`,
          roleId: role.id,
          studentId,
          stage: 'applied',
          note: `Applied via SyncPlacement Portal (${cost} Cr. debited)`,
        },
      ],
      creditTransactions: [...(state.creditTransactions ?? []), debitTxn],
    },
  };
}

/**
 * Awards PPT attendance incentive points (`CR`) once per company PPT.
 */
export function awardPptIncentivePoints(
  state: PlacementState,
  studentId: string,
  roleId: string
): { state: PlacementState; awardedPoints: number } {
  const attendanceKey = `${studentId}:${roleId}`;
  if (state.attendedPptKeys?.[attendanceKey]) {
    return { state, awardedPoints: 0 };
  }

  const role = state.roles.find((r) => r.id === roleId);
  if (!role) return { state, awardedPoints: 0 };

  const points = getRolePptIncentive(role);
  const nowIso = new Date().toISOString();
  const creditTxn: CreditTransaction = {
    id: `txn-ppt-${studentId}-${role.id}-${Date.now()}`,
    studentId,
    ledger: 'incentive',
    direction: 'CR',
    amount: points,
    companyName: role.company,
    roleId: role.id,
    description: `Attended Pre-Placement Talk (${role.pptSchedule ?? 'PPT'})`,
    timestampLabel: 'Just now',
    createdAtIso: nowIso,
  };

  return {
    awardedPoints: points,
    state: {
      ...state,
      attendedPptKeys: {
        ...(state.attendedPptKeys ?? {}),
        [attendanceKey]: true,
      },
      creditTransactions: [...(state.creditTransactions ?? []), creditTxn],
    },
  };
}

/**
 * Converts incentive points into placement credits at 10 Incentive Points = 1 Credit.
 * Writes both a DR row on `incentive` and a CR row on `credits`.
 */
export function convertIncentiveToCredits(
  state: PlacementState,
  studentId: string,
  creditsToMint: number
): { state: PlacementState; error?: string; mintedCredits: number } {
  if (!Number.isInteger(creditsToMint) || creditsToMint <= 0) {
    return { state, mintedCredits: 0, error: 'Select at least 1 credit to convert.' };
  }

  const pointsNeeded = creditsToMint * INCENTIVE_POINTS_PER_CREDIT;
  const summary = computeStudentLedgerSummary(
    studentId,
    state.roles,
    state.pipeline,
    state.creditTransactions ?? []
  );

  if (summary.remainingIncentivePoints < pointsNeeded) {
    return {
      state,
      mintedCredits: 0,
      error: `Need ${pointsNeeded} incentive pts to mint ${creditsToMint} Cr. (you have ${summary.remainingIncentivePoints} pts).`,
    };
  }

  const baseIso = new Date().toISOString();
  const drIncentive: CreditTransaction = {
    id: `txn-conv-dr-${studentId}-${Date.now()}`,
    studentId,
    ledger: 'incentive',
    direction: 'DR',
    amount: pointsNeeded,
    companyName: 'Incentive Conversion',
    description: `Converted ${pointsNeeded} incentive pts → +${creditsToMint} Placement Credit(s)`,
    timestampLabel: 'Just now',
    createdAtIso: baseIso,
  };
  const crCredits: CreditTransaction = {
    id: `txn-conv-cr-${studentId}-${Date.now() + 1}`,
    studentId,
    ledger: 'credits',
    direction: 'CR',
    amount: creditsToMint,
    companyName: 'Incentive Conversion',
    description: `Added +${creditsToMint} Credit(s) from ${pointsNeeded} incentive pts (10 pts = 1 Cr.)`,
    timestampLabel: 'Just now',
    createdAtIso: new Date(Date.now() + 1).toISOString(),
  };

  return {
    mintedCredits: creditsToMint,
    state: {
      ...state,
      creditTransactions: [
        ...(state.creditTransactions ?? []),
        drIncentive,
        crCredits,
      ],
    },
  };
}

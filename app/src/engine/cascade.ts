import {
  CascadeAuditEvent,
  CascadePromotion,
  CascadeRemoval,
  PipelineEntry,
  PipelineStage,
  PlacementState,
  StudentProfile,
} from '../types/placement';

export interface CascadeResult {
  state: PlacementState;
  event: CascadeAuditEvent | null;
  error?: string;
}

function cloneStudents(students: StudentProfile[]): StudentProfile[] {
  return students.map((s) => ({ ...s, skills: [...s.skills] }));
}

function clonePipeline(pipeline: PipelineEntry[]): PipelineEntry[] {
  return pipeline.map((p) => ({ ...p }));
}

function renumberWaitlistForRole(
  pipeline: PipelineEntry[],
  roleId: string
): void {
  const waitlisted = pipeline
    .filter((entry) => entry.roleId === roleId && entry.stage === 'waitlisted')
    .sort((a, b) => (a.waitlistRank ?? 999) - (b.waitlistRank ?? 999));

  waitlisted.forEach((entry, idx) => {
    entry.waitlistRank = idx + 1;
  });
}

/**
 * Atomically enforces the "One Student, One Offer" policy:
 * 1. Marks the student as placed for the winning role.
 * 2. Scrubs them from every other company's shortlist, GD slot, or waitlist.
 * 3. Promotes the next unplaced waitlisted student into each vacated shortlist/GD slot.
 * 4. Stores an immutable snapshot in the audit log so PoCs can undo safely.
 */
export function markStudentPlaced(
  state: PlacementState,
  studentId: string,
  winningRoleId: string,
  timestampIso: string = new Date().toISOString()
): CascadeResult {
  const targetStudent = state.students.find((s) => s.id === studentId);
  const winningRole = state.roles.find((r) => r.id === winningRoleId);

  if (!targetStudent || !winningRole) {
    return { state, event: null, error: 'Student or role not found.' };
  }

  if (targetStudent.placedRoleId) {
    return {
      state,
      event: null,
      error: `${targetStudent.name} is already placed at ${targetStudent.placedCompanyName}.`,
    };
  }

  const previousPipelineSnapshot = clonePipeline(state.pipeline);
  const previousStudentsSnapshot = cloneStudents(state.students);

  const nextStudents = cloneStudents(state.students);
  const nextPipeline = clonePipeline(state.pipeline);
  const roleMap = new Map(state.roles.map((r) => [r.id, r]));
  const studentMap = new Map(nextStudents.map((s) => [s.id, s]));

  const updatedTarget = studentMap.get(studentId)!;
  updatedTarget.placedRoleId = winningRoleId;
  updatedTarget.placedCompanyName = winningRole.company;

  // Mark winning entry as placed (or create one if PoC marks directly)
  const winningEntry = nextPipeline.find(
    (e) => e.roleId === winningRoleId && e.studentId === studentId
  );
  if (winningEntry) {
    winningEntry.stage = 'placed';
    winningEntry.waitlistRank = undefined;
    winningEntry.note = `Placed — Offer accepted (${winningRole.roleTitle})`;
  } else {
    nextPipeline.push({
      id: `pipe-${winningRoleId}-${studentId}`,
      roleId: winningRoleId,
      studentId,
      stage: 'placed',
      note: `Placed — Offer accepted (${winningRole.roleTitle})`,
    });
  }

  const removedFrom: CascadeRemoval[] = [];
  const promoted: CascadePromotion[] = [];
  const affectedRoleIds = new Set<string>([winningRoleId]);

  // Scrub student from all other active company pipelines
  for (const entry of nextPipeline) {
    if (
      entry.studentId === studentId &&
      entry.roleId !== winningRoleId &&
      (entry.stage === 'applied' ||
        entry.stage === 'shortlisted' ||
        entry.stage === 'gd_scheduled' ||
        entry.stage === 'waitlisted')
    ) {
      const prevStage: PipelineStage = entry.stage;
      const prevSlot = entry.slotLabel;
      const otherRole = roleMap.get(entry.roleId);

      entry.stage = 'removed_one_offer';
      entry.waitlistRank = undefined;
      entry.note = `Auto-removed: One Student, One Offer (placed at ${winningRole.company})`;
      affectedRoleIds.add(entry.roleId);

      if (otherRole) {
        removedFrom.push({
          roleId: otherRole.id,
          company: otherRole.company,
          roleTitle: otherRole.roleTitle,
          previousStage: prevStage,
        });
      }

      // Vacating a shortlist or GD slot triggers automatic waitlist promotion
      if (prevStage === 'shortlisted' || prevStage === 'gd_scheduled') {
        const candidates = nextPipeline
          .filter(
            (cand) =>
              cand.roleId === entry.roleId &&
              cand.stage === 'waitlisted' &&
              cand.studentId !== studentId &&
              studentMap.get(cand.studentId)?.placedRoleId === null
          )
          .sort((a, b) => (a.waitlistRank ?? 999) - (b.waitlistRank ?? 999));

        const nextEligible = candidates[0];
        if (nextEligible && otherRole) {
          const fromRank = nextEligible.waitlistRank ?? 1;
          const promotedStudent = studentMap.get(nextEligible.studentId);
          nextEligible.stage = prevStage;
          nextEligible.waitlistRank = undefined;
          nextEligible.slotLabel = prevSlot ?? nextEligible.slotLabel;
          nextEligible.note = `Auto-promoted from Waitlist #${fromRank} after ${updatedTarget.name} placed`;

          promoted.push({
            roleId: otherRole.id,
            company: otherRole.company,
            roleTitle: otherRole.roleTitle,
            studentId: nextEligible.studentId,
            studentName: promotedStudent?.name ?? nextEligible.studentId,
            fromRank,
            toStage: prevStage,
          });
        }
      }
    }
  }

  // Re-number waitlists cleanly for every touched role
  for (const rId of affectedRoleIds) {
    renumberWaitlistForRole(nextPipeline, rId);
  }

  const event: CascadeAuditEvent = {
    id: `cascade-${Date.now()}-${studentId}`,
    timestampIso,
    placedStudentId: studentId,
    placedStudentName: updatedTarget.name,
    winningRoleId,
    winningCompany: winningRole.company,
    winningRoleTitle: winningRole.roleTitle,
    removedFrom,
    promoted,
    previousPipelineSnapshot,
    previousStudentsSnapshot,
  };

  return {
    state: {
      ...state,
      students: nextStudents,
      pipeline: nextPipeline,
      auditLog: [event, ...state.auditLog],
    },
    event,
  };
}

/**
 * Reverses the most recent One-Student-One-Offer cascade event, restoring
 * exact student placement flags, shortlists, GD slots, and waitlist ranks.
 */
export function undoLatestCascade(state: PlacementState): PlacementState {
  if (state.auditLog.length === 0) return state;
  const [latest, ...rest] = state.auditLog;
  return {
    ...state,
    students: cloneStudents(latest.previousStudentsSnapshot),
    pipeline: clonePipeline(latest.previousPipelineSnapshot),
    auditLog: rest,
  };
}

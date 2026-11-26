import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import App from '../../App';
import { PortalLogin } from '../../components/PortalLogin';
import { AdminConsole } from '../../components/AdminConsole';
import { ActionTimeline } from '../../components/ActionTimeline';
import { CompanyChannelPanel } from '../../components/CompanyChannelPanel';
import { CompanyPortal } from '../../components/CompanyPortal';
import { StudentContactDetails } from '../../components/StudentContactDetails';
import { UpdatesWorkspace } from '../../components/UpdatesWorkspace';
import { CalendarWorkspace } from '../../components/CalendarWorkspace';
import { CreditsWorkspace } from '../../components/CreditsWorkspace';
import {
  applyToRoleWithCredits,
  awardPptIncentivePoints,
  BASE_PLACEMENT_CREDITS,
  computeStudentLedgerSummary,
  convertIncentiveToCredits,
} from '../credits';
import {
  buildCalendarEvents,
  format24HourAxis,
  getWeekDays,
} from '../calendar';
import {
  buildCohortNotificationRunbook,
  buildMidnightDigestForStudent,
  buildTenMinuteRemindersForStudent,
} from '../notifications';
import {
  CompanyBriefModal,
  ProfileJafModal,
  QuickFillGFormModal,
} from '../../components/RoleAndCompanyModals';
import { INITIAL_PLACEMENT_STATE } from '../../data/mockPlacementData';
import { evaluateEligibility } from '../eligibility';
import { buildStudentFeed, summarizeCrossIdentityInbox } from '../feedSync';
import { markStudentPlaced, undoLatestCascade } from '../cascade';
import {
  ADMIN_DEMO_CREDENTIALS,
  authenticateAdmin,
  authenticateCompany,
  authenticatePoc,
  authenticateStudent,
} from '../auth';
import {
  canAccessDiscussionGroup,
  hasCompanySelection,
} from '../selections';
import { filterByCtcRange, sortCompanyItems } from '../companySort';
import { extractVaultValue } from '../../components/DataVaultAndGForm';

describe('SyncPlacement Product & Logic Evals', () => {
  const state = INITIAL_PLACEMENT_STATE;
  const gopi = state.students.find((s) => s.id === 'me19b089')!;
  const ananya = state.students.find((s) => s.id === 'cs21b014')!;
  const rohan = state.students.find((s) => s.id === 'me21b042')!;

  it('Eval 1 (Eligibility Engine): filters out branch-ineligible and CGPA-ineligible roles with explicit reasons', () => {
    const flipkart = state.roles.find((r) => r.id === 'flipkart-sde')!;
    const bain = state.roles.find((r) => r.id === 'bain-analyst')!;
    const groww = state.roles.find((r) => r.id === 'groww-apm')!;

    const fkRes = evaluateEligibility(gopi, flipkart);
    expect(fkRes.eligible).toBe(false);
    expect(fkRes.reasons.some((r) => r.includes('Branch ME not open'))).toBe(true);

    const bainRes = evaluateEligibility(gopi, bain);
    expect(bainRes.eligible).toBe(false);
    expect(bainRes.reasons.some((r) => r.includes('below cutoff 8.50'))).toBe(true);

    const growwRes = evaluateEligibility(gopi, groww);
    expect(growwRes.eligible).toBe(true);
    expect(growwRes.reasons).toHaveLength(0);
  });

  it('Eval 2 (CGPA Boundary & Degree): respects exact cutoff boundary and degree restrictions', () => {
    const ti = state.roles.find((r) => r.id === 'ti-analog')!; // EE/ED, Dual/M.Tech, 8.00
    const arjun = state.students.find((s) => s.id === 'ee21b031')!; // EE, B.Tech, 8.65

    const tiRes = evaluateEligibility(arjun, ti);
    expect(tiRes.eligible).toBe(false);
    expect(tiRes.reasons.some((r) => r.includes('Degree B.Tech not open'))).toBe(true);

    const borderlineStudent = { ...gopi, cgpa: 8.5 };
    const bain = state.roles.find((r) => r.id === 'bain-analyst')!;
    expect(evaluateEligibility(borderlineStudent, bain).eligible).toBe(true);
  });

  it('Eval 3 (Action vs FYI & Deadline Ordering): separates deadlines from passive PPT info and sorts urgent actions first', () => {
    const feed = buildStudentFeed(gopi, state.roles, state.updates);

    // Gopi should not see Flipkart SDE, Bain Analyst, or TI Analog in main feed
    const visibleRoleIds = new Set([
      ...feed.actionRequired.map((i) => i.role.id),
      ...feed.passiveInfo.map((i) => i.role.id),
    ]);
    expect(visibleRoleIds.has('flipkart-sde')).toBe(false);
    expect(visibleRoleIds.has('bain-analyst')).toBe(false);
    expect(visibleRoleIds.has('ti-analog')).toBe(false);
    expect(visibleRoleIds.has('groww-apm')).toBe(true);

    // Action items sorted earliest deadline first (Groww 6 PM before SLB 10 PM before MBRDI tomorrow)
    expect(feed.actionRequired.length).toBeGreaterThanOrEqual(3);
    expect(feed.actionRequired[0].role.id).toBe('groww-apm');
    expect(feed.actionRequired[1].role.id).toBe('slb-field');
    expect(feed.actionRequired[2].role.id).toBe('mercedes-rd');

    // Passive info contains only kind === 'info'
    expect(feed.passiveInfo.every((i) => i.update.kind === 'info')).toBe(true);
    expect(feed.hiddenIneligible.length).toBeGreaterThan(0);
  });

  it('Eval 4 (Cross-Identity Inbox): detects external test links routed to personal Gmail / Spam instead of Smail', () => {
    const summary = summarizeCrossIdentityInbox(state.emails, gopi.id);
    expect(summary.totalEmails).toBe(3);
    expect(summary.smailCount).toBe(1);
    expect(summary.gmailCount).toBe(2);
    expect(summary.mismatchedOrSpam).toHaveLength(1);
    expect(summary.mismatchedOrSpam[0].company).toBe('SLB (Schlumberger)');
    expect(summary.mismatchedOrSpam[0].inSpamFolder).toBe(true);
  });

  it('Eval 5 (Data Vault & GForm Auto-Fill): populates all standard student metadata fields leaving only company-specific questions', () => {
    const groww = state.roles.find((r) => r.id === 'groww-apm')!;
    const form1 = groww.gforms[0];
    const vaultMapped = form1.questions.filter((q) => Boolean(q.vaultKey));
    const customQuestions = form1.questions.filter((q) => !q.vaultKey);

    expect(vaultMapped.length).toBe(11);
    expect(customQuestions.length).toBe(1);

    for (const q of vaultMapped) {
      const value = extractVaultValue(gopi, q.vaultKey!);
      expect(value.trim().length).toBeGreaterThan(0);
    }
  });

  it('Eval 6 (One Student, One Offer Cascade): placing Ananya at Flipkart scrubs her from Groww & Bain and promotes Rohan & Priya', () => {
    const res = markStudentPlaced(state, ananya.id, 'flipkart-sde');
    expect(res.error).toBeUndefined();
    expect(res.event).not.toBeNull();

    const next = res.state;
    const updatedAnanya = next.students.find((s) => s.id === ananya.id)!;
    expect(updatedAnanya.placedRoleId).toBe('flipkart-sde');

    // Ananya must have zero remaining active shortlists/GD/waitlists anywhere else
    const ananyaOtherActive = next.pipeline.filter(
      (p) =>
        p.studentId === ananya.id &&
        p.roleId !== 'flipkart-sde' &&
        (p.stage === 'shortlisted' || p.stage === 'gd_scheduled' || p.stage === 'waitlisted')
    );
    expect(ananyaOtherActive).toHaveLength(0);

    // Rohan (Waitlist #1 on Groww) should be promoted to shortlisted; Arjun (#2) becomes #1
    const rohanGroww = next.pipeline.find(
      (p) => p.roleId === 'groww-apm' && p.studentId === rohan.id
    )!;
    expect(rohanGroww.stage).toBe('shortlisted');
    expect(rohanGroww.waitlistRank).toBeUndefined();

    const arjunGroww = next.pipeline.find(
      (p) => p.roleId === 'groww-apm' && p.studentId === 'ee21b031'
    )!;
    expect(arjunGroww.stage).toBe('waitlisted');
    expect(arjunGroww.waitlistRank).toBe(1);

    // Priya (Waitlist #1 on Bain) should be promoted to gd_scheduled preserving GD Panel 2 slot
    const priyaBain = next.pipeline.find(
      (p) => p.roleId === 'bain-analyst' && p.studentId === 'mm21b019'
    )!;
    expect(priyaBain.stage).toBe('gd_scheduled');
    expect(priyaBain.slotLabel).toContain('GD Panel 2');
  });

  it('Eval 7 (Cascade Edge Case — Skip Already-Placed Waitlisted Student & Prevent Double Placement)', () => {
    // First place Rohan at SLB
    const first = markStudentPlaced(state, rohan.id, 'slb-field').state;

    // Attempting to place Rohan a second time must return a safe error
    const doublePlace = markStudentPlaced(first, rohan.id, 'groww-apm');
    expect(doublePlace.error).toBeDefined();
    expect(doublePlace.event).toBeNull();

    // Now place Ananya at Flipkart -> Groww shortlist opens, Rohan is already placed so Arjun (#2 -> #1) must get promoted!
    const second = markStudentPlaced(first, ananya.id, 'flipkart-sde').state;
    const arjunGroww = second.pipeline.find(
      (p) => p.roleId === 'groww-apm' && p.studentId === 'ee21b031'
    )!;
    expect(arjunGroww.stage).toBe('shortlisted');
  });

  it('Eval 8 (Cascade Undo Integrity): undoing latest cascade restores exact pre-cascade pipeline and student status', () => {
    const afterPlace = markStudentPlaced(state, ananya.id, 'flipkart-sde').state;
    const restored = undoLatestCascade(afterPlace);

    expect(restored.auditLog).toHaveLength(0);
    expect(restored.students.find((s) => s.id === ananya.id)!.placedRoleId).toBeNull();
    expect(restored.pipeline).toEqual(state.pipeline);
  });

  it('Eval 9 (Post-Offer Student Feed Lock): once Gopi is placed, all other company updates move out of active feed with clear One-Offer explanation', () => {
    const afterGopiPlaced = markStudentPlaced(state, gopi.id, 'groww-apm').state;
    const updatedGopi = afterGopiPlaced.students.find((s) => s.id === gopi.id)!;
    const feed = buildStudentFeed(updatedGopi, afterGopiPlaced.roles, afterGopiPlaced.updates);

    const nonGrowwActive = [...feed.actionRequired, ...feed.passiveInfo].filter(
      (item) => item.role.id !== 'groww-apm'
    );
    expect(nonGrowwActive).toHaveLength(0);
    expect(
      feed.hiddenIneligible.some((h) =>
        h.eligibility.reasons.some((r) => r.includes('One Student, One Offer'))
      )
    ).toBe(true);
  });

  it('Eval 10 (Portal Authentication): supports Students Section login, Company Section login, and PoC Ops login', () => {
    const studentByRoll = authenticateStudent(state.students, 'ME19B089', 'secret');
    expect(studentByRoll.error).toBeUndefined();
    expect(studentByRoll.session).toMatchObject({ role: 'student', studentId: 'me19b089' });

    const studentBySmail = authenticateStudent(
      state.students,
      'me19b089@smail.iitm.ac.in',
      'secret'
    );
    expect(studentBySmail.session).toMatchObject({ role: 'student', studentId: 'me19b089' });

    const invalidStudent = authenticateStudent(state.students, 'XX99B999', 'secret');
    expect(invalidStudent.session).toBeNull();
    expect(invalidStudent.error).toBeDefined();

    const companyLogin = authenticateCompany(state.roles, 'campus@groww.com', 'GROWW2026');
    expect(companyLogin.error).toBeUndefined();
    expect(companyLogin.session).toMatchObject({
      role: 'company',
      roleId: 'groww-apm',
      companyName: 'Groww',
    });

    const invalidCompany = authenticateCompany(state.roles, 'unknown@corp.com', '1234');
    expect(invalidCompany.session).toBeNull();

    const pocLogin = authenticatePoc('poc.coord@smail.iitm.ac.in', 'IITMPOC2026');
    expect(pocLogin.session).toMatchObject({ role: 'poc' });

    const fjLogin = authenticateCompany(state.roles, 'campus@fischer.com', 'FISCHER2026');
    expect(fjLogin.session).toMatchObject({
      role: 'company',
      roleId: 'fischer-jordan-sde',
      companyName: 'Fischer Jordan',
    });

    const fischerRole = state.roles.find((r) => r.id === 'fischer-jordan-sde')!;
    expect(evaluateEligibility(gopi, fischerRole).eligible).toBe(true);
    expect(fischerRole.jobDetails?.bondRequired).toBe(true);
    expect(fischerRole.jobDetails?.salaryBreakdown).toHaveLength(8);
  });

  it('Eval 11 (System Admin Login): authenticates System Admin with valid passcode and rejects invalid passcodes', () => {
    const validAdmin = authenticateAdmin(
      ADMIN_DEMO_CREDENTIALS.email,
      ADMIN_DEMO_CREDENTIALS.passcode
    );
    expect(validAdmin.error).toBeUndefined();
    expect(validAdmin.session).toMatchObject({
      role: 'admin',
      adminEmail: ADMIN_DEMO_CREDENTIALS.email,
    });

    const badPass = authenticateAdmin(ADMIN_DEMO_CREDENTIALS.email, 'WRONG');
    expect(badPass.session).toBeNull();
    expect(badPass.error).toBeDefined();
  });

  it('Eval 12 (Demo Cohort Scale — 20 Students, 30 Companies, 5 PoCs, 1 Admin): verifies full roster and PoC desk login', () => {
    expect(state.students).toHaveLength(20);
    expect(state.roles).toHaveLength(30);
    expect(state.pocs).toHaveLength(5);

    const poc1 = state.pocs[0];
    const pocLogin = authenticatePoc(poc1.email, poc1.passcode, state.pocs);
    expect(pocLogin.error).toBeUndefined();
    expect(pocLogin.session).toMatchObject({
      role: 'poc',
      pocName: poc1.name,
      pocEmail: poc1.email,
    });

    const badPoc = authenticatePoc(poc1.email, 'BAD-PASS', state.pocs);
    expect(badPoc.session).toBeNull();
    expect(badPoc.error).toBeDefined();
  });

  it('Eval 13 (UI Render Smoke Test): renders App, PortalLogin, CompanyPortal, StudentContactDetails, and AdminConsole without throwing', () => {
    const appHtml = renderToString(React.createElement(App));
    expect(appHtml).toContain('SyncPlacement');

    for (const tab of ['student', 'company', 'poc', 'admin'] as const) {
      const loginHtml = renderToString(
        React.createElement(PortalLogin, {
          students: state.students,
          roles: state.roles,
          pocs: state.pocs,
          initialSection: tab,
          onLogin: () => {},
        })
      );
      expect(loginHtml.length).toBeGreaterThan(100);
    }

    const companyHtml = renderToString(
      React.createElement(CompanyPortal, {
        state,
        roleId: 'fischer-jordan-sde',
        recruiterEmail: 'campus@fischer.com',
        onMarkPlaced: () => {},
        onUndoCascade: () => {},
        onShortlistStudent: () => {},
        onBroadcastUpdate: () => {},
      })
    );
    expect(companyHtml).toContain('Fischer Jordan');

    const contactHtml = renderToString(
      React.createElement(StudentContactDetails, {
        student: gopi,
        onSaveProfile: () => {},
      })
    );
    expect(contactHtml).toContain('Bhukya Gopi Chand Naik');

    const adminHtml = renderToString(
      React.createElement(AdminConsole, {
        state,
        adminEmail: ADMIN_DEMO_CREDENTIALS.email,
        onAddStudent: () => {},
        onDeleteStudent: () => {},
        onAddCompanyRole: () => {},
        onDeleteCompanyRole: () => {},
        onMarkPlaced: () => {},
        onUndoCascade: () => {},
        onBroadcastUpdate: () => {},
        onResetDemo: () => {},
      })
    );
    expect(adminHtml).toContain('System Admin Console');

    const gopiFeed = buildStudentFeed(gopi, state.roles, state.updates);
    const timelineHtml = renderToString(
      React.createElement(ActionTimeline, {
        student: gopi,
        feed: gopiFeed,
        roles: state.roles,
        pipeline: state.pipeline,
        essentialChecks: state.essentialChecks,
        onToggleEssentialCheck: () => {},
        onApplyRole: () => {},
        onOpenUpdatesForRole: () => {},
        onToggleComplete: () => {},
        onOpenGForm: () => {},
        onJumpToInbox: () => {},
      })
    );
    const timelineText = timelineHtml.replace(/<!-- -->/g, '');
    expect(timelineText).toContain('Open Applications (23)');
    expect(timelineText).toContain('Applied (4)');
    expect(timelineText).toContain('All Companies (30)');
    expect(timelineText).toContain('Sl No.');
    expect(timelineText).toContain('Company Name');
    expect(timelineText).toContain('Profile Name');
    expect(timelineText).toContain('CTC');
    expect(timelineText).toContain('Yearly Base');
    expect(timelineText).toContain('Profile Category');
    expect(timelineText).toContain('Resume Deadline');
    expect(timelineText).toContain('Essentials');
    expect(timelineText).toContain('CTC Range');
    expect(timelineText).toContain('HackerRank Slot Confirm');
    expect(timelineText).not.toContain('Sort: Default');

    const updatesHtml = renderToString(
      React.createElement(UpdatesWorkspace, {
        student: gopi,
        roles: state.roles,
        pipeline: state.pipeline,
        updates: state.updates,
        chatMessages: state.chatMessages,
        onSendMessage: () => {},
        onToggleComplete: () => {},
        onOpenGForm: () => {},
        onJumpToInbox: () => {},
      })
    ).replace(/<!-- -->/g, '');
    expect(updatesHtml).toContain('Companies (30)');
    expect(updatesHtml).toContain('Selections (4)');
    expect(updatesHtml).toContain('Resume Deadline');
    expect(updatesHtml).toContain('PPT');
    expect(updatesHtml).toContain('Test');
    expect(updatesHtml).toContain('GD');
    expect(updatesHtml).toContain('Interview Date');
    expect(updatesHtml).toContain('Important Updates · General');
    expect(updatesHtml).toContain('Student Discussion · General');
    expect(updatesHtml).toContain('Test SL');
    expect(updatesHtml).toContain('GD SL');
    expect(updatesHtml).toContain('Interview SL');

    const growwRole = state.roles.find((r) => r.id === 'groww-apm')!;
    const studentChannelHtml = renderToString(
      React.createElement(CompanyChannelPanel, {
        role: growwRole,
        viewer: { id: gopi.id, name: gopi.name, roll: gopi.rollNumber, role: 'student' },
        messages: state.chatMessages,
        updates: state.updates,
        onSendMessage: () => {},
      })
    );
    expect(studentChannelHtml).toContain('Common Discussion');
    expect(studentChannelHtml).toContain('Official Updates');
    expect(studentChannelHtml).not.toContain('Post Update');

    const pocChannelHtml = renderToString(
      React.createElement(CompanyChannelPanel, {
        role: growwRole,
        viewer: { id: state.pocs[0].email, name: state.pocs[0].name, role: 'poc' },
        messages: state.chatMessages,
        updates: state.updates,
        onSendMessage: () => {},
        onPostOfficialUpdate: () => {},
      })
    );
    expect(pocChannelHtml).toContain('Post Update');
  });

  it('Eval 14 (Selections Filter & Gated Discussion Groups): restricts Test SL, GD SL, and Interview SL groups to students who received those selections', () => {
    // Gopi has Groww shortlisted (Test SL + Interview SL, no GD SL)
    const gopiGroww = state.pipeline.find(
      (p) => p.studentId === gopi.id && p.roleId === 'groww-apm'
    );
    expect(hasCompanySelection(gopiGroww)).toBe(true);
    expect(canAccessDiscussionGroup('general', 'student', gopiGroww)).toBe(true);
    expect(canAccessDiscussionGroup('test_sl', 'student', gopiGroww)).toBe(true);
    expect(canAccessDiscussionGroup('interview_sl', 'student', gopiGroww)).toBe(true);
    expect(canAccessDiscussionGroup('gd_sl', 'student', gopiGroww)).toBe(false);

    // Gopi has NO selection on Bain -> Test SL, GD SL, Interview SL all locked
    const gopiBain = state.pipeline.find(
      (p) => p.studentId === gopi.id && p.roleId === 'bain-analyst'
    );
    expect(hasCompanySelection(gopiBain)).toBe(false);
    expect(canAccessDiscussionGroup('general', 'student', gopiBain)).toBe(true);
    expect(canAccessDiscussionGroup('gd_sl', 'student', gopiBain)).toBe(false);

    // Ananya has Bain GD Scheduled -> Test SL + GD SL unlocked, Interview SL locked
    const ananyaBain = state.pipeline.find(
      (p) => p.studentId === ananya.id && p.roleId === 'bain-analyst'
    );
    expect(hasCompanySelection(ananyaBain)).toBe(true);
    expect(canAccessDiscussionGroup('gd_sl', 'student', ananyaBain)).toBe(true);
    expect(canAccessDiscussionGroup('interview_sl', 'student', ananyaBain)).toBe(false);

    // Applied-only student gets General only until shortlisted
    const appliedEntry = {
      id: 'p-test',
      roleId: 'goldman-quant',
      studentId: gopi.id,
      stage: 'applied' as const,
    };
    expect(hasCompanySelection(appliedEntry)).toBe(false);
    expect(canAccessDiscussionGroup('general', 'student', appliedEntry)).toBe(true);
    expect(canAccessDiscussionGroup('test_sl', 'student', appliedEntry)).toBe(false);

    // PoC / Admin / Company can access all groups
    expect(canAccessDiscussionGroup('gd_sl', 'poc', gopiBain)).toBe(true);
    expect(canAccessDiscussionGroup('interview_sl', 'admin', gopiBain)).toBe(true);
  });

  it('Eval 15 (Company Sorting): sorts accurately by CTC, Yearly Base, Profile Category, and Resume Deadline', () => {
    const items = state.roles.map((role) => ({ role }));

    const byCtcDesc = sortCompanyItems(items, 'ctc', 'desc');
    expect(byCtcDesc[0].role.id).toBe('goldman-quant'); // 34.0 LPA
    expect(byCtcDesc[byCtcDesc.length - 1].role.id).toBe('mercedes-rd'); // 16.5 LPA

    const byBaseDesc = sortCompanyItems(items, 'yearly_base', 'desc');
    expect(byBaseDesc[0].role.id).toBe('goldman-quant'); // 24.0 LPA base
    expect(byBaseDesc[1].role.id).toBe('ti-analog'); // 19.5 LPA base

    const byDeadlineAsc = sortCompanyItems(items, 'resume_deadline', 'asc');
    expect(byDeadlineAsc[0].role.id).toBe('flipkart-sde'); // Today, 5:00 PM
    expect(byDeadlineAsc[1].role.id).toBe('groww-apm'); // Today, 6:00 PM

    const byCategoryAsc = sortCompanyItems(items, 'profile_category', 'asc');
    expect(byCategoryAsc[0].role.profileCategory).toBe('Consulting');

    const highCtcOnly = filterByCtcRange(items, 30, 35);
    expect(highCtcOnly.map((i) => i.role.id).sort()).toEqual([
      'fischer-jordan-sde',
      'flipkart-sde',
      'goldman-quant',
    ]);
  });

  it('Eval 16 (Floating Role JAF & Company Overview Modals): renders company brief & JAF flashcard modals', () => {
    for (const role of state.roles) {
      expect(role.overview).toBeTruthy();
      expect(role.overview?.howItWorks.length).toBeGreaterThan(20);
      expect(role.overview?.whatTheyLookFor.length).toBeGreaterThan(0);
    }

    const groww = state.roles.find((r) => r.id === 'groww-apm')!;
    const fischer = state.roles.find((r) => r.id === 'fischer-jordan-sde')!;

    const companyHtml = renderToString(
      React.createElement(CompanyBriefModal, {
        role: groww,
        isEligible: true,
        isApplied: true,
        onClose: () => {},
        onSwitchToJaf: () => {},
      })
    );
    expect(companyHtml).toContain('Groww');
    expect(companyHtml).toContain('Core Business');
    expect(companyHtml).toContain('What They Look For');
    expect(companyHtml).toContain('Work Culture');

    const jafHtml = renderToString(
      React.createElement(ProfileJafModal, {
        role: fischer,
        isEligible: true,
        isApplied: true,
        onClose: () => {},
        onSwitchToCompany: () => {},
      })
    );
    expect(jafHtml).toContain('Fischer Jordan - Software Engineer');
    expect(jafHtml).toContain('Job Details');
    expect(jafHtml).toContain('Job Designation Offered');
    expect(jafHtml).toContain('Selection Process');
    expect(jafHtml).toContain('Mode Of Interview');
    expect(jafHtml).toContain('Test Requirements');
    expect(jafHtml).toContain('Additional Profile Information');
    expect(jafHtml).toContain('Under Graduate Degree');
    expect(jafHtml).toContain('Salary Information');
    expect(jafHtml).toContain('Currency Type');
    expect(jafHtml).toContain('Fixed Basic pay *');
    expect(jafHtml).toContain('ESOPS Information');

    const growwJafHtml = renderToString(
      React.createElement(ProfileJafModal, {
        role: groww,
        isEligible: true,
        isApplied: true,
        onClose: () => {},
        onSwitchToCompany: () => {},
      })
    );
    expect(growwJafHtml).toContain('Selection Process');
    expect(growwJafHtml).toContain('6:30 PM');
    expect(growwJafHtml).toContain('5,00,000 vested over 4 yrs');
  });

  it('Eval 17 (Placement Calendar — My Calendar vs Full Calendar): schedules PPT, Test, GD, and Interview events while strictly excluding resume deadlines', () => {
    const gopi = state.students.find((s) => s.id === 'me19b089')!;
    const myEvents = buildCalendarEvents(gopi, state.roles, state.pipeline, 'my');
    const fullEvents = buildCalendarEvents(gopi, state.roles, state.pipeline, 'full');

    expect(myEvents.length).toBeGreaterThan(0);
    expect(fullEvents.length).toBeGreaterThan(myEvents.length);

    // Strictly excludes resume deadlines in both modes
    for (const ev of [...myEvents, ...fullEvents]) {
      expect(['ppt', 'test', 'gd', 'interview']).toContain(ev.type);
      expect(ev.title.toLowerCase()).not.toContain('resume');
    }

    // My Calendar contains personal shortlist slot labels for Gopi
    const gopiGrowwInt = myEvents.find(
      (ev) => ev.roleId === 'groww-apm' && ev.type === 'interview'
    );
    expect(gopiGrowwInt?.personalSlot).toContain('Case Round');

    // Full Calendar covers ineligible/unapplied roles like Flipkart too
    expect(fullEvents.some((ev) => ev.roleId === 'flipkart-sde')).toBe(true);
    expect(myEvents.some((ev) => ev.roleId === 'flipkart-sde')).toBe(false);

    const myHtml = renderToString(
      React.createElement(CalendarWorkspace, {
        student: gopi,
        roles: state.roles,
        pipeline: state.pipeline,
        scope: 'my',
        onChangeScope: () => {},
      })
    );
    expect(myHtml).toContain('My Calendar');
    expect(myHtml).toContain('Weekly · 24-Hr View');
    expect(myHtml).toContain('00:00');
    expect(myHtml).toContain('23:00');
    expect(myHtml).toContain('Resume deadlines are excluded');
    expect(getWeekDays('2026-11-22')).toHaveLength(7);
    expect(format24HourAxis(23)).toBe('23:00');

    const fullHtml = renderToString(
      React.createElement(CalendarWorkspace, {
        student: gopi,
        roles: state.roles,
        pipeline: state.pipeline,
        scope: 'full',
        onChangeScope: () => {},
      })
    );
    expect(fullHtml).toContain('Full Calendar');
    expect(fullHtml).toContain('Flipkart');
  });

  it('Eval 18 (00:00 Midnight Daily Digest & T-10m Event Reminders): triggers 00:00 IST digest & individual alerts 10 mins prior to every event', () => {
    const gopi = state.students.find((s) => s.id === 'me19b089')!;

    // 1. 00:00 Midnight digest on Nov 26 includes Groww PPT (6:30 PM) & SLB Test (10:00 PM) and excludes resume deadlines
    const nov26Digest = buildMidnightDigestForStudent(
      gopi,
      state.roles,
      state.pipeline,
      '2026-11-26'
    );
    expect(nov26Digest.status).toBe('scheduled');
    expect(nov26Digest.triggerTime24).toBe('00:00');
    expect(nov26Digest.messageBody).toContain('Sent 00:00 IST');
    expect(nov26Digest.messageBody).toContain('Groww');
    expect(nov26Digest.messageBody).toContain('SLB');
    expect(nov26Digest.messageBody.toLowerCase()).not.toContain('resume');

    // 2. Individual T-10m reminders fire 10 minutes before each event start
    const gopiNov26Reminders = buildTenMinuteRemindersForStudent(
      gopi,
      state.roles,
      state.pipeline,
      '2026-11-26'
    );
    const growwPptRem = gopiNov26Reminders.find((r) => r.event.roleId === 'groww-apm');
    const slbTestRem = gopiNov26Reminders.find((r) => r.event.roleId === 'slb-field');
    expect(growwPptRem?.triggerTime24).toBe('18:20'); // 10 mins before 18:30 (6:30 PM)
    expect(slbTestRem?.triggerTime24).toBe('21:50'); // 10 mins before 22:00 (10:00 PM)
    expect(growwPptRem?.messageBody).toContain('Starts in 10 mins');

    // Day 1 interview slot reminder for Gopi (Case Round 3:30 PM -> fires at 15:20)
    const gopiDec1Reminders = buildTenMinuteRemindersForStudent(
      gopi,
      state.roles,
      state.pipeline,
      '2026-12-01'
    );
    const growwIntRem = gopiDec1Reminders.find((r) => r.event.roleId === 'groww-apm');
    expect(growwIntRem?.triggerTime24).toBe('15:20');
    expect(growwIntRem?.messageBody).toContain('Case Round');

    // 3. One-Offer Policy: placing Gopi suppresses both 00:00 digest and T-10m reminders
    const placedGopi = {
      ...gopi,
      placedRoleId: 'groww-apm',
      placedCompanyName: 'Groww',
    };
    const placedDigest = buildMidnightDigestForStudent(
      placedGopi,
      state.roles,
      state.pipeline,
      '2026-11-26'
    );
    expect(placedDigest.status).toBe('skipped');
    expect(placedDigest.skipReason).toBe('placed_one_offer');
    expect(
      buildTenMinuteRemindersForStudent(placedGopi, state.roles, state.pipeline, '2026-11-26')
    ).toHaveLength(0);

    // 4. Full cohort runbook builds 00:00 batch & T-10m queue across all 20 students
    const runbook = buildCohortNotificationRunbook(
      state.students,
      state.roles,
      state.pipeline,
      '2026-12-01'
    );
    expect(runbook.midnightDigests.length).toBeGreaterThan(0);
    expect(runbook.tenMinReminders.length).toBeGreaterThan(0);
  });

  it('Eval 19 (150-Credit Quota, 10:1 Incentive Conversion & CR/DR Ledger): strictly deducts credits on apply and converts PPT points at 10 pts = 1 credit', () => {
    // 1. Fresh student with zero prior applications starts with 150 Credits -> 4-credit apply leaves 146 Cr.
    const devansh = state.students.find((s) => s.id === 'ce21b027')!;
    const cleanState = {
      ...state,
      pipeline: state.pipeline.filter((p) => p.studentId !== devansh.id),
      creditTransactions: [],
      attendedPptKeys: {},
    };
    const before = computeStudentLedgerSummary(
      devansh.id,
      cleanState.roles,
      cleanState.pipeline,
      cleanState.creditTransactions
    );
    expect(before.baseCredits).toBe(BASE_PLACEMENT_CREDITS);
    expect(before.remainingCredits).toBe(150);

    const appliedRes = applyToRoleWithCredits(
      cleanState,
      devansh.id,
      'fischer-jordan-sde' // 4 credits
    );
    expect(appliedRes.error).toBeUndefined();
    const afterApply = computeStudentLedgerSummary(
      devansh.id,
      appliedRes.state.roles,
      appliedRes.state.pipeline,
      appliedRes.state.creditTransactions
    );
    expect(afterApply.usedCredits).toBe(4);
    expect(afterApply.remainingCredits).toBe(146);
    expect(
      afterApply.creditRows.some(
        (row) =>
          row.direction === 'DR' &&
          row.amount === 4 &&
          row.companyName === 'Fischer Jordan'
      )
    ).toBe(true);

    // 2. Insufficient credits strictly blocks application
    const nearEmptyState = {
      ...appliedRes.state,
      creditTransactions: [
        ...(appliedRes.state.creditTransactions ?? []),
        {
          id: 'txn-drain',
          studentId: devansh.id,
          ledger: 'credits' as const,
          direction: 'DR' as const,
          amount: 145,
          companyName: 'Test Drain',
          description: 'Exhaust remaining credits to 1 Cr.',
          timestampLabel: 'Now',
          createdAtIso: '2026-11-26T07:00:00+05:30',
        },
      ],
    };
    const blockedRes = applyToRoleWithCredits(nearEmptyState, devansh.id, 'slb-field');
    expect(blockedRes.error).toContain('Insufficient credits');
    expect(blockedRes.state.pipeline.length).toBe(nearEmptyState.pipeline.length);

    // 3. Attending Groww PPT awards +20 incentive pts (CR); converting at 10:1 yields +2 Credits (CR)
    const pptRes = awardPptIncentivePoints(appliedRes.state, devansh.id, 'groww-apm');
    expect(pptRes.awardedPoints).toBe(20);
    const convRes = convertIncentiveToCredits(pptRes.state, devansh.id, 2);
    expect(convRes.error).toBeUndefined();
    expect(convRes.mintedCredits).toBe(2);

    const afterConv = computeStudentLedgerSummary(
      devansh.id,
      convRes.state.roles,
      convRes.state.pipeline,
      convRes.state.creditTransactions
    );
    expect(afterConv.remainingIncentivePoints).toBe(0);
    expect(afterConv.remainingCredits).toBe(148); // 146 + 2 converted
    expect(
      afterConv.allRows.some(
        (row) =>
          row.ledger === 'incentive' &&
          row.direction === 'CR' &&
          row.companyName === 'Groww' &&
          row.amount === 20
      )
    ).toBe(true);
    expect(
      afterConv.allRows.some(
        (row) =>
          row.ledger === 'credits' &&
          row.direction === 'CR' &&
          row.companyName === 'Incentive Conversion' &&
          row.amount === 2
      )
    ).toBe(true);

    // 4. CreditsWorkspace renders CR/DR transaction rows cleanly
    const ledgerHtml = renderToString(
      React.createElement(CreditsWorkspace, {
        student: devansh,
        roles: convRes.state.roles,
        pipeline: convRes.state.pipeline,
        creditTransactions: convRes.state.creditTransactions,
        attendedPptKeys: convRes.state.attendedPptKeys,
      })
    );
    expect(ledgerHtml).toContain('Credits &amp; Incentive Points Ledger');
    expect(ledgerHtml).toContain('Fischer Jordan');
    expect(ledgerHtml).toContain('Groww');
    expect(ledgerHtml).toContain('CR');
    expect(ledgerHtml).toContain('DR');
  });

  it('Eval 20 (Essentials Direct Website Links, Inline Quick-Fill GForm & Manual Checkbox Control): every essential links directly or opens inline Quick-Fill GForm', () => {
    const gopi = state.students.find((s) => s.id === 'me19b089')!;
    const feed = buildStudentFeed(gopi, state.roles, state.updates);

    // Every essential across all companies has either a direct website url or inline gformId
    for (const role of state.roles) {
      for (const ess of role.essentials ?? []) {
        expect(Boolean(ess.url || ess.gformId)).toBe(true);
      }
    }

    const timelineHtml = renderToString(
      React.createElement(ActionTimeline, {
        student: gopi,
        feed,
        roles: state.roles,
        pipeline: [],
        essentialChecks: state.essentialChecks,
        onToggleComplete: () => {},
        onOpenGForm: () => {},
        onJumpToInbox: () => {},
      })
    );
    expect(timelineHtml).toContain('https://careers.mbrdi.example.com/verify/me19b089');
    expect(timelineHtml).toContain('Quick Fill');

    const groww = state.roles.find((r) => r.id === 'groww-apm')!;
    const gformModalHtml = renderToString(
      React.createElement(QuickFillGFormModal, {
        role: groww,
        form: groww.gforms[0],
        student: gopi,
        onClose: () => {},
        onSubmitForm: () => {},
      })
    );
    expect(gformModalHtml).toContain('Quick-Fill GForm');
    expect(gformModalHtml).toContain('1-Click Auto-Fill');
    expect(gformModalHtml).toContain('check the box manually in Essentials');
  });
});

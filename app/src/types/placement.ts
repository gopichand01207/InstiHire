export type Branch = 'ME' | 'CS' | 'EE' | 'CH' | 'CE' | 'MM' | 'AE' | 'ED';
export type Degree = 'B.Tech' | 'Dual Degree' | 'M.Tech';
export type SourceChannel = 'whatsapp' | 'portal' | 'smail' | 'gmail';
export type EmailAccount = 'smail' | 'gmail';
export type PipelineStage =
  | 'applied'
  | 'shortlisted'
  | 'gd_scheduled'
  | 'waitlisted'
  | 'placed'
  | 'removed_one_offer';

export type SelectionRound = 'test_sl' | 'gd_sl' | 'interview_sl';
export type DiscussionGroup = 'general' | SelectionRound;
export type NotificationChannel = 'whatsapp' | 'sms';

export interface StudentNotificationPrefs {
  enabled: boolean;
  channel: NotificationChannel;
  dailyDigestAtMidnight: boolean; // Triggered at 00:00 IST for that day's My Calendar items
  eventReminder10mBefore: boolean; // Individual reminder triggered 10 minutes prior to each event
}

export interface NotificationDispatchLog {
  id: string;
  studentId: string;
  studentName: string;
  phone: string;
  channel: NotificationChannel;
  kind: 'midnight_digest' | 'ten_min_reminder';
  scheduledDateKey: string;
  triggerTimeLabel: string;
  eventId?: string;
  messageBody: string;
  status: 'sent' | 'simulated' | 'failed';
  dispatchedAtIso: string;
}

export interface StudentProfile {
  id: string;
  rollNumber: string;
  placementCode?: string;
  name: string;
  branch: Branch;
  degree: Degree;
  cgpa: number;
  smail: string;
  gmail: string;
  alternateEmail?: string;
  phone: string;
  alternatePhone?: string;
  notificationPrefs?: StudentNotificationPrefs;
  dob?: string;
  gender?: 'Male' | 'Female' | 'Other';
  pincode?: string;
  tenthPct: string;
  twelfthPct: string;
  jeeAdvRank: string;
  skills: string[];
  internships: string;
  projectsSummary: string;
  resumeUrl: string;
  placedRoleId: string | null;
  placedCompanyName: string | null;
}

export type PortalSession =
  | {
      role: 'student';
      studentId: string;
      loggedInAtIso: string;
    }
  | {
      role: 'company';
      roleId: string;
      companyName: string;
      recruiterEmail: string;
      loggedInAtIso: string;
    }
  | {
      role: 'poc';
      pocName: string;
      pocEmail: string;
      loggedInAtIso: string;
    }
  | {
      role: 'admin';
      adminName: string;
      adminEmail: string;
      loggedInAtIso: string;
    };

export interface GFormQuestion {
  id: string;
  label: string;
  vaultKey?:
    | 'name'
    | 'rollNumber'
    | 'branch'
    | 'degree'
    | 'cgpa'
    | 'smail'
    | 'gmail'
    | 'phone'
    | 'tenthPct'
    | 'twelfthPct'
    | 'jeeAdvRank'
    | 'skills'
    | 'internships'
    | 'resumeUrl';
  section: string;
  required: boolean;
  placeholder?: string;
}

export interface GFormTemplate {
  id: string;
  roleId: string;
  company: string;
  formTitle: string;
  purpose: string;
  dueLabel: string;
  questions: GFormQuestion[];
}

export interface SalaryBreakdownRow {
  program: string;
  ctcAnnual: number;
  grossTaxableAnnual: number;
  fixedMonthlyPay: number;
  includesAllowance: boolean;
  esopsInfo?: string;
  joiningBonus?: number;
  oneTimeAllowanceIncluded: boolean;
  notes?: string;
}

export interface CompanyJobDetails {
  offerType?: 'Domestic' | 'International';
  profileNature?: string;
  currencyType?: string;
  jdPathUrl?: string;
  pptMaterialUrl?: string;
  bondRequired?: boolean;
  bondDetails?: string;
  medicalTestRequired?: boolean;
  externalFormUrl?: string;
  whatsAppGroupUrl?: string;
  interviewMode?: string;
  groupDiscussion?: boolean;
  testRequirements?: string;
  eligibleProgramsDetail?: {
    undergraduate?: string[];
    postgraduate?: string[];
    doctorate?: string[];
  };
  salaryBreakdown?: SalaryBreakdownRow[];
}

export interface CompanyEssentialItem {
  id: string;
  label: string;
  gformId?: string;
  url?: string;
}

export interface CompanyOverview {
  tagline: string;
  sector: string;
  stageAndScale: string;
  headquarters: string;
  howItWorks: string;
  whatTheyLookFor: string;
  workCultureAndWatchouts: string;
  websiteUrl?: string;
}

export interface CompanyRole {
  id: string;
  company: string;
  roleTitle: string;
  profileCategory?: string;
  creditCost?: number; // Placement credits required to apply (default 4)
  pptIncentivePoints?: number; // Incentive points awarded upon attending PPT (default 20)
  ctcTotal: string;
  ctcFixed: string;
  location: string;
  eligibleBranches: Branch[] | ['ALL'];
  eligibleDegrees: Degree[];
  minCgpa: number;
  resumeDeadline?: string;
  pptSchedule?: string;
  testSchedule?: string;
  gdSchedule?: string;
  interviewSchedule?: string;
  essentials?: CompanyEssentialItem[];
  overview?: CompanyOverview;
  applicationSteps: string[];
  jdSummary: string;
  profileInstructions: string;
  gforms: GFormTemplate[];
  jobDetails?: CompanyJobDetails;
}

export interface PlacementUpdate {
  id: string;
  roleId: string;
  company: string;
  roleTitle: string;
  kind: 'action' | 'info';
  targetGroup?: DiscussionGroup;
  title: string;
  body: string;
  deadlineIso?: string;
  deadlineLabel?: string;
  channels: SourceChannel[];
  receivedAtIso: string;
  receivedAtLabel: string;
  ctaType: 'gform' | 'portal' | 'test_link' | 'none';
  ctaLabel?: string;
  gformId?: string;
  rawWhatsAppNoiseCount?: number;
  completedByStudentIds: string[];
}

export interface EmailMessage {
  id: string;
  studentId: string;
  account: EmailAccount;
  expectedAccount: EmailAccount;
  company: string;
  roleId: string;
  subject: string;
  snippet: string;
  receivedAtLabel: string;
  category: 'test_link' | 'shortlist' | 'gd_invite' | 'general';
  inSpamFolder: boolean;
  actionUrl?: string;
  isRead: boolean;
}

export interface PipelineEntry {
  id: string;
  roleId: string;
  studentId: string;
  stage: PipelineStage;
  selectionRounds?: SelectionRound[];
  waitlistRank?: number;
  slotLabel?: string;
  note?: string;
}

export interface CascadeRemoval {
  roleId: string;
  company: string;
  roleTitle: string;
  previousStage: PipelineStage;
}

export interface CascadePromotion {
  roleId: string;
  company: string;
  roleTitle: string;
  studentId: string;
  studentName: string;
  fromRank: number;
  toStage: PipelineStage;
}

export interface CascadeAuditEvent {
  id: string;
  timestampIso: string;
  placedStudentId: string;
  placedStudentName: string;
  winningRoleId: string;
  winningCompany: string;
  winningRoleTitle: string;
  removedFrom: CascadeRemoval[];
  promoted: CascadePromotion[];
  previousPipelineSnapshot: PipelineEntry[];
  previousStudentsSnapshot: StudentProfile[];
}

export interface PocAccount {
  id: string;
  name: string;
  rollNumber: string;
  email: string;
  passcode: string;
  department: string;
  assignedCompanies: string[];
}

export interface CompanyChatMessage {
  id: string;
  roleId: string;
  group?: DiscussionGroup;
  senderId: string;
  senderName: string;
  senderRoll?: string;
  senderRole: 'student' | 'poc' | 'admin' | 'company';
  text: string;
  timestampLabel: string;
  createdAtIso: string;
}

export type LedgerBucket = 'credits' | 'incentive';
export type TransactionDirection = 'CR' | 'DR';

export interface CreditTransaction {
  id: string;
  studentId: string;
  ledger: LedgerBucket;
  direction: TransactionDirection;
  amount: number;
  companyName: string;
  roleId?: string;
  description: string;
  timestampLabel: string;
  createdAtIso: string;
}

export interface PlacementState {
  students: StudentProfile[];
  roles: CompanyRole[];
  pocs: PocAccount[];
  updates: PlacementUpdate[];
  emails: EmailMessage[];
  pipeline: PipelineEntry[];
  chatMessages: CompanyChatMessage[];
  essentialChecks?: Record<string, boolean>;
  creditTransactions?: CreditTransaction[];
  attendedPptKeys?: Record<string, boolean>; // `${studentId}:${roleId}`
  dispatchLogs?: NotificationDispatchLog[];
  auditLog: CascadeAuditEvent[];
}

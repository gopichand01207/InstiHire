import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Calendar,
  ChevronDown,
  Coins,
  Contact,
  Database,
  Layers,
  LogOut,
  Mail,
  MessageSquare,
  RotateCcw,
} from 'lucide-react';
import { INITIAL_PLACEMENT_STATE } from './data/mockPlacementData';
import { markStudentPlaced, undoLatestCascade } from './engine/cascade';
import { CalendarScope } from './engine/calendar';
import {
  applyToRoleWithCredits,
  awardPptIncentivePoints,
  computeStudentLedgerSummary,
  convertIncentiveToCredits,
} from './engine/credits';
import { buildCohortNotificationRunbook } from './engine/notifications';
import { buildStudentFeed, summarizeCrossIdentityInbox } from './engine/feedSync';
import { ActionTimeline } from './components/ActionTimeline';
import { AdminConsole } from './components/AdminConsole';
import { CalendarWorkspace } from './components/CalendarWorkspace';
import { CreditsWorkspace } from './components/CreditsWorkspace';
import { ChannelViewerIdentity } from './components/CompanyChannelPanel';
import { CompanyPortal } from './components/CompanyPortal';
import { CrossIdentityInbox } from './components/CrossIdentityInbox';
import { DataVaultAndGForm } from './components/DataVaultAndGForm';
import { PocResolutionTracker } from './components/PocResolutionTracker';
import { LoginSection, PortalLogin } from './components/PortalLogin';
import { StudentContactDetails } from './components/StudentContactDetails';
import { UpdatesWorkspace } from './components/UpdatesWorkspace';
import {
  CompanyChatMessage,
  CompanyRole,
  DiscussionGroup,
  NotificationDispatchLog,
  PlacementState,
  PlacementUpdate,
  PortalSession,
  StudentProfile,
} from './types/placement';

const STORAGE_KEY = 'syncplacement_state_v15';
const SESSION_KEY = 'syncplacement_session_v2';

type StudentTab = 'timeline' | 'updates' | 'calendar' | 'credits' | 'inbox' | 'vault' | 'contact';

function mergeSeedRoles(
  existingRoles: CompanyRole[],
  deletedIds?: Set<string>
): CompanyRole[] {
  const seedById = new Map(INITIAL_PLACEMENT_STATE.roles.map((r) => [r.id, r]));
  const updatedExisting = existingRoles.map((r) => {
    const seed = seedById.get(r.id);
    return seed ? { ...r, ...seed } : r;
  });
  const presentIds = new Set(updatedExisting.map((r) => r.id));
  const missingSeedRoles = INITIAL_PLACEMENT_STATE.roles.filter(
    (seed) => !presentIds.has(seed.id) && !deletedIds?.has(seed.id)
  );
  return [...updatedExisting, ...missingSeedRoles];
}

function loadInitialState(): PlacementState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlacementState>;
      if (
        parsed &&
        Array.isArray(parsed.students) &&
        parsed.students.length > 0 &&
        Array.isArray(parsed.roles) &&
        parsed.roles.length > 0 &&
        Array.isArray(parsed.pocs) &&
        Array.isArray(parsed.updates) &&
        Array.isArray(parsed.emails) &&
        Array.isArray(parsed.pipeline) &&
        Array.isArray(parsed.auditLog)
      ) {
        return {
          ...(parsed as PlacementState),
          roles: mergeSeedRoles(parsed.roles),
          chatMessages: Array.isArray(parsed.chatMessages)
            ? parsed.chatMessages
            : INITIAL_PLACEMENT_STATE.chatMessages,
          essentialChecks:
            parsed.essentialChecks && typeof parsed.essentialChecks === 'object'
              ? parsed.essentialChecks
              : INITIAL_PLACEMENT_STATE.essentialChecks ?? {},
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return INITIAL_PLACEMENT_STATE;
}

function loadInitialSession(): PortalSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PortalSession>;
      if (
        parsed &&
        (parsed.role === 'student' ||
          parsed.role === 'company' ||
          parsed.role === 'poc' ||
          parsed.role === 'admin')
      ) {
        return parsed as PortalSession;
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function App() {
  const [state, setState] = useState<PlacementState>(loadInitialState);
  const [session, setSession] = useState<PortalSession | null>(loadInitialSession);
  const [loginSection, setLoginSection] = useState<LoginSection>('student');
  const [studentTab, setStudentTab] = useState<StudentTab>('timeline');
  const [calendarScope, setCalendarScope] = useState<CalendarScope>('my');
  const [calendarMenuOpen, setCalendarMenuOpen] = useState(false);
  const calendarMenuRef = useRef<HTMLDivElement | null>(null);
  const deletedRoleIdsRef = useRef<Set<string>>(new Set());
  const [targetFormId, setTargetFormId] = useState<string | null>(null);
  const [targetUpdatesRoleId, setTargetUpdatesRoleId] = useState<string | null>(null);

  // Sync any newly added seed companies into live React state (survives Vite HMR state retention)
  useEffect(() => {
    setState((prev) => {
      const mergedRoles = mergeSeedRoles(prev.roles, deletedRoleIdsRef.current);
      if (
        mergedRoles.length === prev.roles.length &&
        mergedRoles.every((r, idx) => r === prev.roles[idx])
      ) {
        return prev;
      }
      return {
        ...prev,
        roles: mergedRoles,
      };
    });
  }, [INITIAL_PLACEMENT_STATE.roles]);

  useEffect(() => {
    if (!calendarMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (calendarMenuRef.current && !calendarMenuRef.current.contains(e.target as Node)) {
        setCalendarMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [calendarMenuOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota issues
    }
  }, [state]);

  useEffect(() => {
    try {
      if (session) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore quota issues
    }
  }, [session]);

  const activeStudent = useMemo(() => {
    if (session?.role === 'student') {
      return state.students.find((s) => s.id === session.studentId) ?? state.students[0];
    }
    return state.students[0];
  }, [session, state.students]);

  const feed = useMemo(
    () => buildStudentFeed(activeStudent, state.roles, state.updates),
    [activeStudent, state.roles, state.updates]
  );

  const inboxSummary = useMemo(
    () => summarizeCrossIdentityInbox(state.emails, activeStudent.id),
    [state.emails, activeStudent.id]
  );

  const handleToggleUpdateComplete = (updateId: string) => {
    setState((prev) => ({
      ...prev,
      updates: prev.updates.map((u) => {
        if (u.id !== updateId) return u;
        const already = u.completedByStudentIds.includes(activeStudent.id);
        return {
          ...u,
          completedByStudentIds: already
            ? u.completedByStudentIds.filter((id) => id !== activeStudent.id)
            : [...u.completedByStudentIds, activeStudent.id],
        };
      }),
    }));
  };

  const handleOpenGForm = (gformId: string) => {
    setTargetFormId(gformId);
    setStudentTab('vault');
  };

  const handleUpdateStudentProfile = (updated: StudentProfile) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === updated.id ? updated : s)),
    }));
  };

  const handleDispatchNotifications = (logs: NotificationDispatchLog[]) => {
    if (logs.length === 0) return;
    setState((prev) => ({
      ...prev,
      dispatchLogs: [...logs, ...(prev.dispatchLogs ?? [])].slice(0, 120),
    }));
  };

  // Client-side minute watcher: auto-dispatches 00:00 IST digest & T-10m reminders when active
  useEffect(() => {
    const checkClockAndDispatch = () => {
      const now = new Date();
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
        .formatToParts(now)
        .reduce<Record<string, string>>((acc, p) => {
          acc[p.type] = p.value;
          return acc;
        }, {});

      const dateKey = `${parts.year}-${parts.month}-${parts.day}`;
      const hh = parts.hour === '24' ? '00' : parts.hour;
      const hhmm = `${hh}:${parts.minute}`;
      const runbook = buildCohortNotificationRunbook(
        state.students,
        state.roles,
        state.pipeline,
        dateKey
      );
      const existingIds = new Set((state.dispatchLogs ?? []).map((l) => l.id));
      const pendingLogs: NotificationDispatchLog[] = [];
      const nowIso = now.toISOString();

      if (hhmm === '00:00') {
        for (const digest of runbook.midnightDigests) {
          const deterministicId = `auto-mid-${dateKey}-${digest.studentId}`;
          if (!existingIds.has(deterministicId)) {
            pendingLogs.push({
              id: deterministicId,
              studentId: digest.studentId,
              studentName: digest.studentName,
              phone: digest.phone,
              channel: digest.channel,
              kind: 'midnight_digest',
              scheduledDateKey: dateKey,
              triggerTimeLabel: '00:00 IST',
              messageBody: digest.messageBody,
              status: 'sent',
              dispatchedAtIso: nowIso,
            });
          }
        }
      }

      for (const rem of runbook.tenMinReminders) {
        if (rem.triggerTime24 !== hhmm) continue;
        const deterministicId = `auto-t10-${rem.id}`;
        if (!existingIds.has(deterministicId)) {
          pendingLogs.push({
            id: deterministicId,
            studentId: rem.studentId,
            studentName: rem.studentName,
            phone: rem.phone,
            channel: rem.channel,
            kind: 'ten_min_reminder',
            scheduledDateKey: rem.dateKey,
            triggerTimeLabel: rem.triggerTimeLabel,
            eventId: rem.event.id,
            messageBody: rem.messageBody,
            status: 'sent',
            dispatchedAtIso: nowIso,
          });
        }
      }

      if (pendingLogs.length > 0) {
        handleDispatchNotifications(pendingLogs);
      }
    };

    checkClockAndDispatch();
    const intervalId = window.setInterval(checkClockAndDispatch, 30_000);
    return () => window.clearInterval(intervalId);
  }, [state.students, state.roles, state.pipeline, state.dispatchLogs]);

  const handleSubmitGForm = (formId: string) => {
    setState((prev) => ({
      ...prev,
      updates: prev.updates.map((u) => {
        if (u.gformId !== formId) return u;
        if (u.completedByStudentIds.includes(activeStudent.id)) return u;
        return {
          ...u,
          completedByStudentIds: [...u.completedByStudentIds, activeStudent.id],
        };
      }),
    }));
  };

  const handleToggleEssentialCheck = (roleId: string, essentialId: string) => {
    const key = `${activeStudent.id}:${roleId}:${essentialId}`;
    setState((prev) => ({
      ...prev,
      essentialChecks: {
        ...(prev.essentialChecks ?? {}),
        [key]: !prev.essentialChecks?.[key],
      },
    }));
  };

  const handleMarkEmailRead = (emailId: string) => {
    setState((prev) => ({
      ...prev,
      emails: prev.emails.map((em) =>
        em.id === emailId ? { ...em, isRead: true } : em
      ),
    }));
  };

  const handleMarkPlaced = (studentId: string, winningRoleId: string) => {
    setState((prev) => {
      const res = markStudentPlaced(prev, studentId, winningRoleId);
      return res.state;
    });
  };

  const handleShortlistStudent = (studentId: string, roleId: string) => {
    setState((prev) => {
      const existing = prev.pipeline.find(
        (p) => p.studentId === studentId && p.roleId === roleId
      );
      if (existing) {
        if (existing.stage !== 'applied') return prev;
        return {
          ...prev,
          pipeline: prev.pipeline.map((p) =>
            p.id === existing.id
              ? {
                  ...p,
                  stage: 'shortlisted',
                  slotLabel: 'Interview Slot · TBD',
                  note: 'Shortlisted via Company Section Portal',
                }
              : p
          ),
        };
      }
      return {
        ...prev,
        pipeline: [
          ...prev.pipeline,
          {
            id: `p-${roleId}-${studentId}-${Date.now()}`,
            roleId,
            studentId,
            stage: 'shortlisted',
            slotLabel: 'Interview Slot · TBD',
            note: 'Shortlisted via Company Section Portal',
          },
        ],
      };
    });
  };

  const handleApplyRole = (roleId: string) => {
    setState((prev) => applyToRoleWithCredits(prev, activeStudent.id, roleId).state);
  };

  const handleAttendPpt = (roleId: string) => {
    setState((prev) => awardPptIncentivePoints(prev, activeStudent.id, roleId).state);
  };

  const handleConvertIncentives = (creditsToMint: number) => {
    setState((prev) =>
      convertIncentiveToCredits(prev, activeStudent.id, creditsToMint).state
    );
  };

  const creditSummary = useMemo(
    () =>
      computeStudentLedgerSummary(
        activeStudent.id,
        state.roles,
        state.pipeline,
        state.creditTransactions ?? []
      ),
    [activeStudent.id, state.roles, state.pipeline, state.creditTransactions]
  );

  const handleUndoCascade = () => {
    setState((prev) => undoLatestCascade(prev));
  };

  const handleBroadcastUpdate = (newUpdate: PlacementUpdate) => {
    setState((prev) => ({
      ...prev,
      updates: [newUpdate, ...prev.updates],
    }));
  };

  const channelViewer: ChannelViewerIdentity = useMemo(() => {
    if (session?.role === 'poc') {
      return {
        id: session.pocEmail,
        name: session.pocName,
        role: 'poc',
      };
    }
    if (session?.role === 'admin') {
      return {
        id: session.adminEmail,
        name: 'System Admin',
        role: 'admin',
      };
    }
    if (session?.role === 'company') {
      return {
        id: session.recruiterEmail,
        name: `${session.companyName} Recruiter`,
        role: 'company',
      };
    }
    return {
      id: activeStudent.id,
      name: activeStudent.name,
      roll: activeStudent.rollNumber,
      role: 'student',
    };
  }, [session, activeStudent]);

  const handleSendCompanyMessage = (
    roleId: string,
    text: string,
    group: DiscussionGroup = 'general'
  ) => {
    const clean = text.trim();
    if (!clean) return;
    const now = new Date();
    const newMsg: CompanyChatMessage = {
      id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      roleId,
      group,
      senderId: channelViewer.id,
      senderName: channelViewer.name,
      senderRoll: channelViewer.roll,
      senderRole: channelViewer.role,
      text: clean,
      timestampLabel: 'Just now',
      createdAtIso: now.toISOString(),
    };
    setState((prev) => ({
      ...prev,
      chatMessages: [...(prev.chatMessages ?? []), newMsg],
    }));
  };

  const handleResetDemo = () => {
    deletedRoleIdsRef.current.clear();
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_PLACEMENT_STATE);
    setTargetFormId(null);
  };

  const handleAddStudent = (student: StudentProfile) => {
    setState((prev) => ({
      ...prev,
      students: [...prev.students, student],
    }));
  };

  const handleDeleteStudent = (studentId: string) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== studentId),
      pipeline: prev.pipeline.filter((p) => p.studentId !== studentId),
      emails: prev.emails.filter((e) => e.studentId !== studentId),
    }));
  };

  const handleAddCompanyRole = (role: CompanyRole) => {
    setState((prev) => ({
      ...prev,
      roles: [...prev.roles, role],
    }));
  };

  const handleDeleteCompanyRole = (roleId: string) => {
    deletedRoleIdsRef.current.add(roleId);
    setState((prev) => ({
      ...prev,
      roles: prev.roles.filter((r) => r.id !== roleId),
      pipeline: prev.pipeline.filter((p) => p.roleId !== roleId),
      updates: prev.updates.filter((u) => u.roleId !== roleId),
    }));
  };

  const handleSignOut = (nextSection?: LoginSection) => {
    if (nextSection) {
      setLoginSection(nextSection);
    } else if (session?.role === 'company') {
      setLoginSection('company');
    } else if (session?.role === 'poc') {
      setLoginSection('poc');
    } else if (session?.role === 'admin') {
      setLoginSection('admin');
    } else {
      setLoginSection('student');
    }
    setSession(null);
    setTargetFormId(null);
  };

  if (!session) {
    return (
      <PortalLogin
        students={state.students}
        roles={state.roles}
        pocs={state.pocs}
        initialSection={loginSection}
        onLogin={(nextSession) => {
          setSession(nextSession);
          setStudentTab('timeline');
        }}
      />
    );
  }

  const pendingActionCount = feed.actionRequired.filter((a) => !a.isCompleted).length;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col">
      {/* Minimalist Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-zinc-200/80">
        <div className="max-w-7xl mx-auto px-5 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-zinc-900 shrink-0">
              SyncPlacement
            </span>
            <span className="text-zinc-300">/</span>
            <span className="text-xs font-medium text-zinc-500 truncate">
              {session.role === 'student'
                ? activeStudent.rollNumber
                : session.role === 'company'
                ? session.companyName
                : session.role === 'admin'
                ? 'System Admin'
                : session.pocName}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {session.role === 'student' && (
              <select
                aria-label="Active student profile"
                value={activeStudent.id}
                onChange={(e) =>
                  setSession({
                    role: 'student',
                    studentId: e.target.value,
                    loggedInAtIso: session.loggedInAtIso,
                  })
                }
                className="rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 focus:outline-none focus:border-zinc-400"
              >
                {state.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.branch} · {s.cgpa.toFixed(2)})
                    {s.placedRoleId ? ' · Placed' : ''}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Switch portal section"
              value=""
              onChange={(e) => {
                const target = e.target.value as LoginSection;
                if (target) handleSignOut(target);
              }}
              className="hidden sm:block rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 focus:outline-none"
            >
              <option value="" disabled>
                Switch portal…
              </option>
              {session.role !== 'student' && <option value="student">Student Login</option>}
              {session.role !== 'company' && <option value="company">Company Login</option>}
              {session.role !== 'poc' && <option value="poc">PoC Login</option>}
              {session.role !== 'admin' && <option value="admin">Admin Login</option>}
            </select>

            <button
              onClick={handleResetDemo}
              title="Reset sample data"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>

        {/* Minimal Student Sub-Navigation */}
        {session.role === 'student' && (
          <div className="max-w-7xl mx-auto px-5 flex items-center flex-wrap gap-5 border-t border-zinc-100">
            <button
              onClick={() => {
                setStudentTab('timeline');
                setCalendarMenuOpen(false);
              }}
              className={`py-2.5 text-xs font-medium border-b-2 transition inline-flex items-center gap-1.5 whitespace-nowrap ${
                studentTab === 'timeline'
                  ? 'border-zinc-900 text-zinc-900'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              Timeline
              {pendingActionCount > 0 && (
                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-zinc-100 text-zinc-700">
                  {pendingActionCount}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                setStudentTab('updates');
                setCalendarMenuOpen(false);
              }}
              className={`py-2.5 text-xs font-medium border-b-2 transition inline-flex items-center gap-1.5 whitespace-nowrap ${
                studentTab === 'updates'
                  ? 'border-zinc-900 text-zinc-900'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Updates
              <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-zinc-100 text-zinc-700">
                {state.roles.length}
              </span>
            </button>

            {/* Calendar Dropdown: My Calendar / Full Calendar */}
            <div className="relative" ref={calendarMenuRef}>
              <button
                type="button"
                onClick={() => setCalendarMenuOpen((prev) => !prev)}
                aria-expanded={calendarMenuOpen}
                aria-haspopup="menu"
                className={`py-2.5 text-xs font-medium border-b-2 transition inline-flex items-center gap-1.5 whitespace-nowrap ${
                  studentTab === 'calendar'
                    ? 'border-zinc-900 text-zinc-900'
                    : 'border-transparent text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                Calendar
                <ChevronDown
                  className={`w-3 h-3 transition-transform ${
                    calendarMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {calendarMenuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full mt-1 w-44 rounded-xl border border-zinc-200 bg-white shadow-xl py-1.5 z-40"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setCalendarScope('my');
                      setStudentTab('calendar');
                      setCalendarMenuOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs transition flex items-center justify-between ${
                      studentTab === 'calendar' && calendarScope === 'my'
                        ? 'bg-zinc-100 font-semibold text-zinc-900'
                        : 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900'
                    }`}
                  >
                    <span>My Calendar</span>
                    {studentTab === 'calendar' && calendarScope === 'my' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-900" />
                    )}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setCalendarScope('full');
                      setStudentTab('calendar');
                      setCalendarMenuOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs transition flex items-center justify-between ${
                      studentTab === 'calendar' && calendarScope === 'full'
                        ? 'bg-zinc-100 font-semibold text-zinc-900'
                        : 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900'
                    }`}
                  >
                    <span>Full Calendar</span>
                    {studentTab === 'calendar' && calendarScope === 'full' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-900" />
                    )}
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => {
                setStudentTab('inbox');
                setCalendarMenuOpen(false);
              }}
              className={`py-2.5 text-xs font-medium border-b-2 transition inline-flex items-center gap-1.5 whitespace-nowrap ${
                studentTab === 'inbox'
                  ? 'border-zinc-900 text-zinc-900'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Inbox
              {inboxSummary.mismatchedOrSpam.length > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              )}
            </button>

            <button
              onClick={() => {
                setStudentTab('credits');
                setCalendarMenuOpen(false);
              }}
              className={`py-2.5 text-xs font-medium border-b-2 transition inline-flex items-center gap-1.5 whitespace-nowrap ${
                studentTab === 'credits'
                  ? 'border-zinc-900 text-zinc-900'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              Credits &amp; Pts
              <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-zinc-100 text-zinc-700 tabular-nums">
                {creditSummary.remainingCredits} Cr.
              </span>
            </button>

            <button
              onClick={() => {
                setStudentTab('vault');
                setCalendarMenuOpen(false);
              }}
              className={`py-2.5 text-xs font-medium border-b-2 transition inline-flex items-center gap-1.5 whitespace-nowrap ${
                studentTab === 'vault'
                  ? 'border-zinc-900 text-zinc-900'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Vault &amp; Auto-Fill
            </button>

            <button
              onClick={() => {
                setStudentTab('contact');
                setCalendarMenuOpen(false);
              }}
              className={`py-2.5 text-xs font-medium border-b-2 transition inline-flex items-center gap-1.5 whitespace-nowrap ${
                studentTab === 'contact'
                  ? 'border-zinc-900 text-zinc-900'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <Contact className="w-3.5 h-3.5" />
              Contact Details
            </button>
          </div>
        )}
      </header>

      {/* Main Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-5 py-6">
        {session.role === 'student' && (
          <>
            {studentTab === 'timeline' && (
              <ActionTimeline
                student={activeStudent}
                feed={feed}
                roles={state.roles}
                pipeline={state.pipeline}
                essentialChecks={state.essentialChecks}
                creditTransactions={state.creditTransactions}
                onToggleEssentialCheck={handleToggleEssentialCheck}
                onApplyRole={handleApplyRole}
                onOpenUpdatesForRole={(roleId) => {
                  setTargetUpdatesRoleId(roleId);
                  setStudentTab('updates');
                }}
                onOpenCreditsLedger={() => setStudentTab('credits')}
                onToggleComplete={handleToggleUpdateComplete}
                onOpenGForm={handleOpenGForm}
                onJumpToInbox={() => setStudentTab('inbox')}
              />
            )}
            {studentTab === 'updates' && (
              <UpdatesWorkspace
                student={activeStudent}
                roles={state.roles}
                pipeline={state.pipeline}
                updates={state.updates}
                chatMessages={state.chatMessages}
                initialRoleId={targetUpdatesRoleId}
                onSendMessage={handleSendCompanyMessage}
                onToggleComplete={handleToggleUpdateComplete}
                onOpenGForm={handleOpenGForm}
                onJumpToInbox={() => setStudentTab('inbox')}
              />
            )}
            {studentTab === 'calendar' && (
              <CalendarWorkspace
                student={activeStudent}
                roles={state.roles}
                pipeline={state.pipeline}
                scope={calendarScope}
                dispatchLogs={state.dispatchLogs}
                onChangeScope={setCalendarScope}
                onApplyRole={handleApplyRole}
                onOpenUpdatesForRole={(roleId) => {
                  setTargetUpdatesRoleId(roleId);
                  setStudentTab('updates');
                }}
                onOpenAlertSettings={() => setStudentTab('contact')}
                onDispatchNotifications={handleDispatchNotifications}
              />
            )}
            {studentTab === 'credits' && (
              <CreditsWorkspace
                student={activeStudent}
                roles={state.roles}
                pipeline={state.pipeline}
                creditTransactions={state.creditTransactions}
                attendedPptKeys={state.attendedPptKeys}
                onAttendPpt={handleAttendPpt}
                onConvertIncentives={handleConvertIncentives}
              />
            )}
            {studentTab === 'inbox' && (
              <CrossIdentityInbox
                student={activeStudent}
                emails={state.emails}
                onMarkRead={handleMarkEmailRead}
              />
            )}
            {studentTab === 'vault' && (
              <DataVaultAndGForm
                student={activeStudent}
                roles={state.roles}
                initialFormId={targetFormId}
                onUpdateVault={handleUpdateStudentProfile}
                onSubmitGForm={handleSubmitGForm}
              />
            )}
            {studentTab === 'contact' && (
              <StudentContactDetails
                student={activeStudent}
                onSaveProfile={handleUpdateStudentProfile}
              />
            )}
          </>
        )}

        {session.role === 'company' && (
          <CompanyPortal
            state={state}
            roleId={session.roleId}
            recruiterEmail={session.recruiterEmail}
            onMarkPlaced={handleMarkPlaced}
            onUndoCascade={handleUndoCascade}
            onShortlistStudent={handleShortlistStudent}
            onBroadcastUpdate={handleBroadcastUpdate}
            onSendMessage={handleSendCompanyMessage}
          />
        )}

        {session.role === 'poc' && (
          <PocResolutionTracker
            state={state}
            viewer={channelViewer}
            onMarkPlaced={handleMarkPlaced}
            onUndoCascade={handleUndoCascade}
            onBroadcastUpdate={handleBroadcastUpdate}
            onSendMessage={handleSendCompanyMessage}
            onDispatchNotifications={handleDispatchNotifications}
          />
        )}

        {session.role === 'admin' && (
          <AdminConsole
            state={state}
            adminEmail={session.adminEmail}
            viewer={channelViewer}
            onAddStudent={handleAddStudent}
            onDeleteStudent={handleDeleteStudent}
            onAddCompanyRole={handleAddCompanyRole}
            onDeleteCompanyRole={handleDeleteCompanyRole}
            onMarkPlaced={handleMarkPlaced}
            onUndoCascade={handleUndoCascade}
            onBroadcastUpdate={handleBroadcastUpdate}
            onSendMessage={handleSendCompanyMessage}
            onDispatchNotifications={handleDispatchNotifications}
            onResetDemo={handleResetDemo}
          />
        )}
      </main>
    </div>
  );
}

export default App;

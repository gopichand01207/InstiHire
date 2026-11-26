# InstiHire

**InstiHire** (**SyncPlacement**) is a full-stack campus placement coordination workspace built with React, TypeScript, Vite, and Tailwind CSS. It acts as a **synchronous workflow and data-circulation layer** connecting **Students**, **Placement Coordinators (PoCs)**, **Company Recruiters**, and **System Admins**—eliminating overdependence on noisy WhatsApp groups, preventing critical information loss in linear chat threads, and keeping multi-channel placement operations in real-time sync.

---

## Why SyncPlacement Ensures Synchronous Data Circulation Across Places

During campus placement seasons, critical information fragments across **5+ disconnected places**: the institute placement portal, massive cohort WhatsApp groups, official institute email (`@smail`), personal email (`@gmail`), repetitive company Google Forms, and PoC-maintained Google Sheets.

When all coordination falls back on normal WhatsApp chats, two structural failures happen:
1. **Information Loss in Linear Chat Threads:** High-priority deadlines, test links, venue changes, and shortlist updates are buried within minutes under hundreds of off-topic replies, duplicate doubts, and cross-branch broadcasts.
2. **Manual Synchronization Drift:** A single status change—such as a student accepting an offer or a GD slot moving—requires manual cross-editing across multiple sheets, groups, and calendars, causing missed opportunities, double-bookings, and stale waitlists.

SyncPlacement solves both by turning **structured state** into the single source of truth that circulates synchronously to every stakeholder and delivery channel:

### 1. Replacing Chat Chaos with Structured Channels & Pinned Official Updates
- **Separation of Official Signal vs. Peer Noise (`UpdatesWorkspace.tsx` & `CompanyChannelPanel.tsx`):** Every company space separates **Official Updates** (published by PoCs, Admins, or Recruiters and categorized into hard `action` deadlines vs. passive `info` announcements) from **Student Discussion** threads. Critical instructions never scroll away into chat history.
- **Role-Gated Round Groups (`src/engine/selections.ts`):** Instead of creating dozens of ad-hoc WhatsApp sub-groups (and accidentally leaving out shortlisted candidates or leaking private links), each company workspace automatically provisions four channels:
  - `General` (open to students, PoCs, recruiters, and admins)
  - `Test SL` (unlocked only for students with test shortlists)
  - `GD SL` (unlocked only for students scheduled for Group Discussions)
  - `Interview SL` (unlocked only for interview shortlists)
- **Action vs. FYI Timeline (`src/engine/feedSync.ts` & `ActionTimeline.tsx`):** Aggregates multi-channel updates (`portal`, `whatsapp`, `smail`, `gmail`) into a unified feed, surfacing incomplete **Needs Action** items sorted by earliest deadline first (`<24h` urgency indicators) while separating passive FYI announcements and counting condensed WhatsApp noise.

### 2. Zero-FOMO Deterministic Eligibility Filtering
- **Branch, Degree, CGPA & Offer-Status Filtering (`src/engine/eligibility.ts`):** `evaluateEligibility()` automatically suppresses roles a student cannot apply to (e.g., branch restrictions, degree restrictions like `Dual Degree`/`M.Tech` vs. `B.Tech`, strict CGPA cutoffs, or post-offer lockouts).
- **Full Transparency (`Inspect Hidden Ineligible`):** Students only revert to WhatsApp groups when they distrust silent filters. SyncPlacement records exact human-readable rejection reasons for every hidden role so students can verify why an update was filtered out at any time.

### 3. Unified Cross-Identity Inbox (`@smail` + `@gmail` Rescue)
- **Bridging Dual Email Identities (`CrossIdentityInbox.tsx` & `summarizeCrossIdentityInbox`):** Institute announcements arrive on `@smail`, while external assessment platforms (e.g., HackerRank, SHL) frequently route invites to personal `@gmail`—often landing in Spam.
- **Spam & Wrong-Account Detection:** SyncPlacement merges both inboxes into one filterable stream and raises top-level alerts whenever an assessment link lands in `inSpamFolder` or arrives in the wrong account (`account !== expectedAccount`).

### 4. Atomic "One Student, One Offer" Cascade Across All Stakeholders
- **Single-Click Pipeline Synchronization (`src/engine/cascade.ts`):** When a student is marked `Placed` (from the **Company Portal**, **PoC Ops Center**, or **System Admin Console**), `markStudentPlaced()` atomically:
  1. Marks the student as `placed` on the winning role.
  2. Scrubs (`removed_one_offer`) that student from every other company's active `applied`, `shortlisted`, `gd_scheduled`, or `waitlisted` pipeline.
  3. Promotes the lowest-rank **unplaced** waitlisted candidate into each vacated shortlist or GD slot (preserving original `slotLabel` assignments and safely skipping waitlisted students already placed elsewhere).
  4. Re-numbers remaining waitlist ranks cleanly.
  5. Locks the placed student's active feed and suppresses further calendar reminders under One-Offer policy.
- **Full Audit Log & 1-Click Undo (`undoLatestCascade`):** Every cascade stores pre-cascade student and pipeline snapshots so accidental placements can be reversed cleanly in one click.

### 5. Verified Data Vault & 1-Click Form Auto-Fill
- **Eliminating Redundant Company GForms (`DataVaultAndGForm.tsx` & `RoleAndCompanyModals.tsx`):** Students maintain their academic scores (10th/12th %, CGPA, JEE rank), dual emails, phone numbers, skills, internships, and resume URL once in the **Verified Data Vault** (synced with **Contact Details**).
- **1-Click Auto-Fill + Live Eligibility Recalculation:** Both the dedicated Vault workspace and inline **Quick-Fill GForm** modals populate all mapped standard fields in one click, highlighting only company-specific questions and syncing submission status directly back to the student's **Action Timeline** and **Essentials** checklist. Saving Vault edits immediately recalculates role eligibility across the app.

### 6. Synchronous 24-Hour Calendar & Automated Midnight / T-10m Alerts
- **`My Calendar` vs. `Full Calendar` (`src/engine/calendar.ts` & `CalendarWorkspace.tsx`):** Renders a 24-hour (`00:00`–`23:00`) weekly schedule covering `PPT`, `Test`, `GD`, and `Interview` events (including personal shortlist slot labels), while **strictly excluding resume deadlines** so preparation/interview blocks remain uncluttered.
- **WhatsApp/SMS as a Just-in-Time Delivery Pipe (`src/engine/notifications.ts` & `server/notificationWorker.mjs`):**
  - **00:00 IST Midnight Daily Digest:** Sends each active student their exact `My Calendar` schedule for the day (skipping opted-out or already-placed students).
  - **T-10 Minute Event Reminders:** Fires individual reminders 10 minutes before each PPT, Test, GD, or Interview starts.
  - Supports **Meta WhatsApp Cloud API v20.0**, **Twilio SMS**, client-side 30-second clock watching in `App.tsx`, and structured dry-run dispatch logs when API credentials are not configured.

### 7. Placement Credits Ledger, Role Discovery & 4-Portal Sync
- **150-Credit Application Quota & 10:1 PPT Incentives (`src/engine/credits.ts` & `CreditsWorkspace.tsx`):** Tracks `CR`/`DR` transactions—deducting role credit costs on application, blocking applications when credits are insufficient, awarding `+20` incentive points for PPT attendance, and converting points into Placement Credits at `10 pts = 1 credit`.
- **Rich Company Directory & JAF Flashcards (`src/engine/companySort.ts`, `CompanyJobDetailsPanel.tsx`):** Supports `Open Applications`, `Applied`, and `All Companies` views, multi-field sorting (`CTC`, `Yearly Base`, `Profile Category`, `Resume Deadline`), CTC range filtering, floating Company Overview & full JAF salary/bond breakdowns, and direct Essentials links.
- **Four Synchronized Portals (`PortalLogin.tsx` & `src/engine/auth.ts`):**
  - **Student Portal:** Timeline, Updates & Round Channels, Calendar (`My` / `Full`), Unified Inbox, Credits & Pts Ledger, Vault & Auto-Fill, and Contact Details / Notification Preferences.
  - **Company Recruiter Portal (`CompanyPortal.tsx`):** Manage applicants, shortlist candidates, broadcast announcements, participate in company channels, and mark offers accepted.
  - **PoC Ops Center (`PocResolutionTracker.tsx`):** Cross-company shortlist/GD/waitlist management, live cascade audit diffs with Undo, structured update composer, and cohort notification runbook dispatch.
  - **System Admin Console (`AdminConsole.tsx`):** Full student & company role CRUD, cross-portal cascade oversight, cohort runbook controls, and state reset.

---

## Architecture & Project Structure

```text
.
├── README.md
└── app/
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    ├── server/
    │   └── notificationWorker.mjs      # 00:00 IST digest & T-10m WhatsApp/SMS scheduler
    └── src/
        ├── App.tsx                     # Root state, localStorage persistence, 4-portal routing
        ├── types/
        │   └── placement.ts            # Core domain models (Student, Role, Pipeline, Alerts, Ledger)
        ├── data/
        │   ├── mockPlacementData.ts    # Seeded cohort (20 students, PoCs, emails, pipelines, updates)
        │   └── additionalCompanies.ts  # Extended company profiles, JAF breakdowns & overviews
        ├── engine/                     # Pure, deterministic TypeScript business logic
        │   ├── auth.ts                 # Student, Company, PoC, and Admin portal authentication
        │   ├── calendar.ts             # 24-hr weekly calendar builder (My vs. Full scope)
        │   ├── cascade.ts              # Atomic One-Student-One-Offer cascade & undo engine
        │   ├── companySort.ts          # CTC, Yearly Base, Category & Deadline sorting/filtering
        │   ├── credits.ts              # 150-credit quota, PPT incentives & CR/DR ledger math
        │   ├── eligibility.ts          # Branch, Degree, CGPA & offer-status eligibility checks
        │   ├── feedSync.ts             # Action vs. FYI partitioning & cross-identity inbox alerts
        │   ├── notifications.ts        # 00:00 IST digest & T-10m reminder runbook generator
        │   ├── selections.ts           # Round-gated channel access (General/Test/GD/Interview SL)
        │   └── __tests__/
        │       └── evals.test.ts       # 20 automated Vitest product & edge-case evaluations
        └── components/                 # Modular React UI workspaces & floating modals
            ├── ActionTimeline.tsx
            ├── AdminConsole.tsx
            ├── CalendarWorkspace.tsx
            ├── CompanyChannelPanel.tsx
            ├── CompanyJobDetailsPanel.tsx
            ├── CompanyPortal.tsx
            ├── CreditsWorkspace.tsx
            ├── CrossIdentityInbox.tsx
            ├── DataVaultAndGForm.tsx
            ├── PocResolutionTracker.tsx
            ├── PortalLogin.tsx
            ├── RoleAndCompanyModals.tsx
            ├── StudentContactDetails.tsx
            └── UpdatesWorkspace.tsx
```

---

## Getting Started

### Prerequisites
- **Node.js** 18+ and **npm**

### Run Locally
```bash
cd app
npm install
npm run dev
```
Open the local Vite URL (default `http://localhost:5173`). The login screen includes **1-click demo sign-in** options across all four portals (**Student**, **Company**, **PoC**, and **System Admin**), plus a top-bar **Reset** button to restore initial seeded data in `localStorage`.

### Run Automated Test Suite
```bash
cd app
npm test -- --run
```
Runs all **20 Vitest product and logic evaluations** in [`app/src/engine/__tests__/evals.test.ts`](./app/src/engine/__tests__/evals.test.ts), covering eligibility boundaries, deadline sorting, dual-email spam detection, Vault auto-fill, multi-company waitlist cascades, double-placement guards, cascade undo, role-gated discussion channels, sorting, 24-hour calendars, midnight/T-10m reminders, credit ledger math, and UI render smoke checks.

### Production Build
```bash
cd app
npm run build         # Standard Vite production bundle (app/dist)
npm run build:single  # Self-contained single-file HTML bundle via vite-plugin-singlefile
```

### Notification Worker (Optional Live Delivery)
[`app/server/notificationWorker.mjs`](./app/server/notificationWorker.mjs) dispatches `00:00 IST` daily digests and `T-10 min` reminders via:
- **Meta WhatsApp Cloud API v20.0:** Set `WHATSAPP_PHONE_NUMBER_ID` and `WHATSAPP_ACCESS_TOKEN`.
- **Twilio WhatsApp / SMS Fallback:** Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER`.
- **Dry-Run Mode:** When no credentials are set, structured payload logs are emitted safely without external network calls.
